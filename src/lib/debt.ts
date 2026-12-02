import "server-only";
import { prisma } from "./db";
import { getSetting } from "./settings";

export const DEFAULT_FEE_KEY = "finance.defaultMonthlyFee";

export async function getDefaultMonthlyFee(): Promise<number> {
  const raw = await getSetting(DEFAULT_FEE_KEY);
  const n = parseInt(String(raw ?? ""), 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export interface StudentDebt {
  accrued: number;
  paid: number;
  manual: number;
  discount: number;
  debt: number;
  credit: number;
  months: number;
  since: Date | null;
  overdueMonths: number;
  inactive: boolean;
}

const EMPTY: StudentDebt = { accrued: 0, paid: 0, manual: 0, discount: 0, debt: 0, credit: 0, months: 0, since: null, overdueMonths: 0, inactive: false };

const monthIndex = (d: Date) => d.getFullYear() * 12 + d.getMonth();

export const PRORATE_FROM = new Date(2026, 9, 28);
export const PRORATE_LEAVE_FROM = new Date(2026, 11, 1);

export type FeeRow = { monthlyFee: number | null; fromMonth: number };

export interface FeeGroup {
  monthlyFee: number | null;
  weekdays: string | null;
  lessonsPerMonth: number | null;
  feeHistory?: FeeRow[];
  program: { monthlyFee: number | null; lessonsPerMonth: number | null; feeHistory?: FeeRow[] };
}
const FEE_ROW_SELECT = { select: { monthlyFee: true, fromMonth: true } } as const;
export const FEE_GROUP_SELECT = {
  monthlyFee: true, weekdays: true, lessonsPerMonth: true, feeHistory: FEE_ROW_SELECT,
  program: { select: { monthlyFee: true, lessonsPerMonth: true, feeHistory: FEE_ROW_SELECT } },
} as const;
export const FEE_PROGRAM_SELECT = { monthlyFee: true, feeHistory: FEE_ROW_SELECT } as const;

function feeAt(current: number | null, rows: FeeRow[] | undefined, mIdx: number): number | null {
  if (!rows || rows.length === 0) return current;
  let best: FeeRow | null = null;
  for (const r of rows) if (r.fromMonth <= mIdx && (!best || r.fromMonth > best.fromMonth)) best = r;
  return best ? best.monthlyFee : current;
}

export function groupFeeAt(g: Pick<FeeGroup, "monthlyFee" | "feeHistory"> & { program: Pick<FeeGroup["program"], "monthlyFee" | "feeHistory"> }, mIdx: number): number | null {
  return feeAt(g.monthlyFee, g.feeHistory, mIdx) ?? feeAt(g.program.monthlyFee, g.program.feeHistory, mIdx);
}

export function monthLessonDays(g: FeeGroup, mIdx: number): number[] | null {
  const days = new Set((g.weekdays ?? "").split(",").map((x) => parseInt(x, 10)).filter((n) => n >= 1 && n <= 7));
  if (days.size === 0) return null;
  const y = Math.floor(mIdx / 12), mo = mIdx % 12;
  const dim = new Date(y, mo + 1, 0).getDate();
  const out: number[] = [];
  for (let d = 1; d <= dim; d++) {
    const wd = ((new Date(y, mo, d).getDay() + 6) % 7) + 1;
    if (days.has(wd)) out.push(d);
  }
  const cap = g.lessonsPerMonth ?? g.program.lessonsPerMonth ?? 0;
  return cap > 0 ? out.slice(0, cap) : out;
}

export function enrollmentMonthFee(g: FeeGroup, joinedAt: Date, mIdx: number, leftAt?: Date | null): number {
  const fee = groupFeeAt(g, mIdx) ?? 0;
  if (fee <= 0) return fee;
  const startsHere = monthIndex(joinedAt) === mIdx && joinedAt.getTime() >= PRORATE_FROM.getTime();
  const endsHere = !!leftAt && monthIndex(leftAt) === mIdx && leftAt.getTime() >= PRORATE_LEAVE_FROM.getTime();
  if (!startsHere && !endsHere) return fee;
  const dim = new Date(Math.floor(mIdx / 12), (mIdx % 12) + 1, 0).getDate();
  const fromDay = startsHere ? joinedAt.getDate() : 1;
  const toDay = endsHere ? leftAt!.getDate() : dim;
  if (toDay < fromDay) return 0;
  const lessons = monthLessonDays(g, mIdx);
  const share = lessons && lessons.length > 0
    ? lessons.filter((d) => d >= fromDay && d <= toDay).length / lessons.length
    : (toDay - fromDay + 1) / dim;
  return Math.round((fee * share) / 1000) * 1000;
}

export function pauseCredit(g: FeeGroup, leftAt: Date, rejoinAt: Date): number {
  const lastIdx = monthIndex(leftAt);
  const rejoinIdx = monthIndex(rejoinAt);
  const fee = groupFeeAt(g, rejoinIdx) ?? 0;
  if (fee <= 0 || rejoinIdx <= lastIdx) return 0;
  let skipped = 0;
  for (let m = lastIdx + 1; m < rejoinIdx; m++) skipped += groupFeeAt(g, m) ?? 0;
  const firstMonth = Math.max(0, fee - enrollmentMonthFee(g, rejoinAt, rejoinIdx));
  return skipped + firstMonth;
}

export function billedMonths(from: Date, now: Date, until?: Date | null): number {
  const end = until && until.getTime() < now.getTime() ? until : now;
  return Math.max(0, monthIndex(end) - monthIndex(from) + 1);
}

function enrolledWithFee(enr: { joinedAt: Date; leftAt: Date | null; isActive: boolean; group: FeeGroup }[], m: number): boolean {
  return enr.some((e) => {
    const from = monthIndex(e.joinedAt);
    const until = e.leftAt ? monthIndex(e.leftAt) : (e.isActive ? Infinity : from);
    return m >= from && m <= until && (groupFeeAt(e.group, m) ?? 0) > 0;
  });
}

type FeeEnrollment = { joinedAt: Date; leftAt: Date | null; isActive: boolean; group: FeeGroup };

function feeSeries(createdAt: Date, enr: FeeEnrollment[], defaultFee: number, toIdx: number): { since: Date; fees: number[] } {
  let since = createdAt;
  for (const e of enr) if (e.joinedAt < since) since = e.joinedAt;
  const fees: number[] = [];
  for (let m = monthIndex(since); m <= toIdx; m++) {
    let monthFee = 0;
    let inGroup = false;
    for (const e of enr) {
      const from = monthIndex(e.joinedAt);
      const until = e.leftAt ? monthIndex(e.leftAt) : (e.isActive ? Infinity : from);
      if (m >= from && m <= until) {
        inGroup = true;
        monthFee += enrollmentMonthFee(e.group, e.joinedAt, m, e.leftAt);
      }
    }
    fees.push(inGroup && monthFee > 0 ? monthFee : inGroup && enrolledWithFee(enr, m) ? 0 : defaultFee);
  }
  return { since, fees };
}

export async function monthPaymentShares(studentIds: string[], month: Date): Promise<Map<string, { paid: number; discount: number }>> {
  const out = new Map<string, { paid: number; discount: number }>();
  if (studentIds.length === 0) return out;
  const mIdx = monthIndex(month);
  const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
  const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 1);

  const [students, enrollments, payments, defaultFee] = await Promise.all([
    prisma.student.findMany({ where: { id: { in: studentIds } }, select: { id: true, createdAt: true } }),
    prisma.groupStudent.findMany({
      where: { studentId: { in: studentIds } },
      select: { studentId: true, joinedAt: true, leftAt: true, isActive: true, group: { select: FEE_GROUP_SELECT } },
    }),
    prisma.payment.findMany({
      where: { studentId: { in: studentIds }, status: { in: ["PAID", "PENDING", "ADJUST"] } },
      select: { studentId: true, amount: true, status: true, discount: true, createdAt: true },
    }),
    getDefaultMonthlyFee(),
  ]);

  const enrBy = new Map<string, FeeEnrollment[]>();
  for (const e of enrollments) {
    const arr = enrBy.get(e.studentId) ?? [];
    arr.push(e);
    enrBy.set(e.studentId, arr);
  }
  const payBy = new Map<string, typeof payments>();
  for (const p of payments) {
    const arr = payBy.get(p.studentId) ?? [];
    arr.push(p);
    payBy.set(p.studentId, arr);
  }

  for (const st of students) {
    const { since, fees } = feeSeries(st.createdAt, enrBy.get(st.id) ?? [], defaultFee, mIdx);
    const sinceIdx = monthIndex(since);
    let accruedBefore = 0, accruedNow = 0;
    fees.forEach((f, i) => {
      if (sinceIdx + i < mIdx) accruedBefore += f;
      accruedNow += f;
    });
    let cover = 0, paidAll = 0, discountAll = 0, addedBefore = 0, forgiven = 0, paidInMonth = 0, discountInMonth = 0;
    for (const p of payBy.get(st.id) ?? []) {
      const inMonth = p.createdAt >= monthStart && p.createdAt < monthEnd;
      if (p.status === "PAID") {
        cover += p.amount + p.discount;
        paidAll += p.amount;
        discountAll += p.discount;
        if (inMonth) { paidInMonth += p.amount; discountInMonth += p.discount; }
      } else if (p.createdAt < monthEnd) {
        if (p.amount < 0) forgiven -= p.amount;
        else addedBefore += p.amount;
      }
    }
    if (accruedNow <= 0) {
      out.set(st.id, { paid: paidInMonth, discount: discountInMonth });
      continue;
    }
    const before0 = accruedBefore + addedBefore;
    const forgivenBefore = Math.min(forgiven, before0);
    const owedBefore = before0 - forgivenBefore;
    const owedMonth = Math.max(0, accruedNow - accruedBefore - (forgiven - forgivenBefore));
    const covered = Math.max(0, Math.min(cover - owedBefore, owedMonth));
    const paid = paidAll + discountAll > 0 ? (covered * paidAll) / (paidAll + discountAll) : 0;
    out.set(st.id, { paid, discount: covered - paid });
  }
  for (const id of studentIds) if (!out.has(id)) out.set(id, { paid: 0, discount: 0 });
  return out;
}

export async function computeDebts(
  studentIds: string[],
  now = new Date(),
  opts: { excludeGroupIds?: string[] } = {},
): Promise<Map<string, StudentDebt>> {
  const out = new Map<string, StudentDebt>();
  if (studentIds.length === 0) return out;
  const excluded = new Set(opts.excludeGroupIds ?? []);

  const [students, enrollments, payments, defaultFee] = await Promise.all([
    prisma.student.findMany({ where: { id: { in: studentIds } }, select: { id: true, createdAt: true, eduStatus: true } }),
    prisma.groupStudent.findMany({
      where: { studentId: { in: studentIds } },
      select: {
        studentId: true,
        groupId: true,
        joinedAt: true,
        leftAt: true,
        isActive: true,
        group: { select: FEE_GROUP_SELECT },
      },
    }),
    prisma.payment.findMany({
      where: { studentId: { in: studentIds }, status: { in: ["PAID", "PENDING", "ADJUST"] } },
      select: { studentId: true, amount: true, status: true, discount: true },
    }),
    getDefaultMonthlyFee(),
  ]);

  const byStudent = new Map<string, typeof enrollments>();
  for (const e of enrollments) {
    if (excluded.has(e.groupId)) continue;
    const arr = byStudent.get(e.studentId) ?? [];
    arr.push(e);
    byStudent.set(e.studentId, arr);
  }

  const nowIdx = monthIndex(now);
  const feesByStudent = new Map<string, number[]>();

  for (const st of students) {
    const { since, fees } = feeSeries(st.createdAt, byStudent.get(st.id) ?? [], defaultFee, nowIdx);
    const accrued = fees.reduce((a, f) => a + f, 0);
    feesByStudent.set(st.id, fees);
    out.set(st.id, { ...EMPTY, accrued, months: fees.length, since, inactive: st.eduStatus !== "ACTIVE" });
  }

  for (const id of studentIds) if (!out.has(id)) out.set(id, { ...EMPTY });

  for (const p of payments) {
    const cur = out.get(p.studentId);
    if (!cur) continue;
    if (p.status === "PAID") { cur.paid += p.amount; cur.discount += p.discount; }
    else cur.manual += p.amount;
  }

  for (const v of out.values()) {
    v.debt = Math.max(0, v.accrued + v.manual - v.paid - v.discount);
    v.credit = Math.max(0, v.paid + v.discount - v.accrued - v.manual);
    if (v.inactive) v.debt = 0;
  }

  for (const [id, v] of out) {
    if (v.debt <= 0) continue;
    let cover = v.paid + v.discount + (v.manual < 0 ? -v.manual : 0);
    let owed = 0;
    for (const fee of feesByStudent.get(id) ?? []) {
      if (fee <= 0) continue;
      if (cover >= fee) { cover -= fee; continue; }
      owed += (fee - cover) / fee;
      cover = 0;
    }
    v.overdueMonths = owed > 0 ? Math.round(owed * 10) / 10 : 1;
  }
  return out;
}

export async function computeDebt(studentId: string, now = new Date()): Promise<StudentDebt> {
  const m = await computeDebts([studentId], now);
  return m.get(studentId) ?? { ...EMPTY };
}

export async function totalDebt(where: object = {}, now = new Date()): Promise<{ total: number; debtors: number }> {
  const ids = (await prisma.student.findMany({ where, select: { id: true } })).map((x) => x.id);
  const map = await computeDebts(ids, now);
  let total = 0, debtors = 0;
  for (const v of map.values()) if (v.debt > 0) { total += v.debt; debtors++; }
  return { total, debtors };
}

export interface PaymentMonth {
  month: string;
  fee: number;
  extra: number;
  forgiven: number;
  covered: number;
  items: { paymentId: string; amount: number }[];
}

export interface PaymentMonths {
  months: PaymentMonth[];
  surplus: { paymentId: string; amount: number }[];
}

export async function studentPaymentMonths(studentId: string, now = new Date()): Promise<PaymentMonths> {
  const [student, enrollments, payments, defaultFee] = await Promise.all([
    prisma.student.findUnique({ where: { id: studentId }, select: { createdAt: true } }),
    prisma.groupStudent.findMany({
      where: { studentId },
      select: { joinedAt: true, leftAt: true, isActive: true, group: { select: FEE_GROUP_SELECT } },
    }),
    prisma.payment.findMany({
      where: { studentId, status: { in: ["PAID", "PENDING", "ADJUST"] } },
      orderBy: { createdAt: "asc" },
      select: { id: true, amount: true, discount: true, status: true, createdAt: true },
    }),
    getDefaultMonthlyFee(),
  ]);
  if (!student) return { months: [], surplus: [] };

  const { since, fees } = feeSeries(student.createdAt, enrollments, defaultFee, monthIndex(now));
  const sinceIdx = monthIndex(since);
  const key = (m: number) => `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}`;
  const months: PaymentMonth[] = fees.map((fee, i) => ({ month: key(sinceIdx + i), fee, extra: 0, forgiven: 0, covered: 0, items: [] }));
  const byKey = new Map(months.map((m) => [m.month, m]));
  const monthFor = (d: Date) => {
    const k = key(Math.max(sinceIdx, Math.min(monthIndex(d), sinceIdx + months.length - 1)));
    return byKey.get(k);
  };

  type Bucket = { m: PaymentMonth; left: number; fee: boolean };
  const buckets: Bucket[] = [];
  let forgive = 0;
  for (const p of payments) {
    if (p.status === "PAID") continue;
    if (p.amount < 0) forgive -= p.amount;
    else { const m = monthFor(p.createdAt); if (m) m.extra += p.amount; }
  }
  for (const m of months) {
    if (m.extra > 0) buckets.push({ m, left: m.extra, fee: false });
    if (m.fee > 0) buckets.push({ m, left: m.fee, fee: true });
  }
  for (const b of buckets) {
    if (forgive <= 0) break;
    const take = Math.min(forgive, b.left);
    b.left -= take;
    b.m.forgiven += take;
    forgive -= take;
  }

  const surplus: { paymentId: string; amount: number }[] = [];
  let bi = 0;
  for (const p of payments) {
    if (p.status !== "PAID") continue;
    let rest = p.amount + p.discount;
    while (rest > 0 && bi < buckets.length) {
      const b = buckets[bi];
      if (b.left <= 0) { bi++; continue; }
      const take = Math.min(rest, b.left);
      b.left -= take;
      rest -= take;
      if (b.fee) b.m.covered += take;
      const last = b.m.items[b.m.items.length - 1];
      if (last && last.paymentId === p.id) last.amount += take;
      else b.m.items.push({ paymentId: p.id, amount: take });
    }
    if (rest > 0) surplus.push({ paymentId: p.id, amount: rest });
  }
  return { months, surplus };
}

export async function monthlyFees(studentIds: string[], month: Date): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (studentIds.length === 0) return out;
  const m = monthIndex(month);
  const [students, enrollments, defaultFee] = await Promise.all([
    prisma.student.findMany({ where: { id: { in: studentIds } }, select: { id: true, createdAt: true, eduStatus: true } }),
    prisma.groupStudent.findMany({
      where: { studentId: { in: studentIds } },
      select: {
        studentId: true, joinedAt: true, leftAt: true, isActive: true,
        group: { select: FEE_GROUP_SELECT },
      },
    }),
    getDefaultMonthlyFee(),
  ]);
  const byStudent = new Map<string, typeof enrollments>();
  for (const e of enrollments) {
    const arr = byStudent.get(e.studentId) ?? [];
    arr.push(e);
    byStudent.set(e.studentId, arr);
  }
  for (const st of students) {
    const enr = byStudent.get(st.id) ?? [];
    let since = st.createdAt;
    for (const e of enr) if (e.joinedAt < since) since = e.joinedAt;
    if (st.eduStatus !== "ACTIVE" || m < monthIndex(since)) { out.set(st.id, 0); continue; }
    let fee = 0;
    for (const e of enr) {
      const from = monthIndex(e.joinedAt);
      const until = e.leftAt ? monthIndex(e.leftAt) : (e.isActive ? Infinity : from);
      if (m >= from && m <= until) fee += enrollmentMonthFee(e.group, e.joinedAt, m, e.leftAt);
    }
    out.set(st.id, fee > 0 ? fee : enrolledWithFee(enr, m) ? 0 : defaultFee);
  }
  return out;
}
