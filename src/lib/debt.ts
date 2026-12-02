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

type FeeEnrollment = { joinedAt: Date; leftAt: Date | null; isActive: boolean; pauses?: string | null; group: FeeGroup };

export type Pause = { from: string; to: string };

export function parsePauses(raw: string | null | undefined): { from: Date; to: Date }[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .map((p: Pause) => ({ from: new Date(p.from), to: new Date(p.to) }))
      .filter((p) => !Number.isNaN(p.from.getTime()) && !Number.isNaN(p.to.getTime()));
  } catch {
    return [];
  }
}

export function pausedWholeMonth(raw: string | null | undefined, mIdx: number): boolean {
  return parsePauses(raw).some((p) => mIdx > monthIndex(p.from) && mIdx < monthIndex(p.to));
}

export function enrollmentFeeAt(e: { joinedAt: Date; leftAt: Date | null; pauses?: string | null; group: FeeGroup }, mIdx: number): number {
  let fee = enrollmentMonthFee(e.group, e.joinedAt, mIdx, e.leftAt);
  for (const p of parsePauses(e.pauses)) {
    const a = monthIndex(p.from), b = monthIndex(p.to);
    if (b <= a) continue;
    if (mIdx > a && mIdx < b) return 0;
    if (mIdx === a) fee = Math.min(fee, enrollmentMonthFee(e.group, e.joinedAt, mIdx, p.from));
    if (mIdx === b) fee = Math.min(fee, enrollmentMonthFee(e.group, p.to, mIdx));
  }
  return fee;
}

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
        monthFee += enrollmentFeeAt(e, m);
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
      select: { studentId: true, joinedAt: true, leftAt: true, isActive: true, pauses: true, group: { select: FEE_GROUP_SELECT } },
    }),
    prisma.payment.findMany({
      where: { studentId: { in: studentIds }, OR: [{ status: "PAID" }, { status: { in: ["PENDING", "ADJUST"] }, createdAt: { lt: monthEnd } }] },
      select: { id: true, studentId: true, amount: true, status: true, discount: true, createdAt: true },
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
    const pays = payBy.get(st.id) ?? [];
    if (fees.reduce((a, f) => a + f, 0) <= 0 || mIdx < sinceIdx) {
      let paid = 0, discount = 0;
      for (const p of pays) if (p.status === "PAID" && p.createdAt >= monthStart && p.createdAt < monthEnd) { paid += p.amount; discount += p.discount; }
      out.set(st.id, { paid, discount });
      continue;
    }
    const { feeItems } = allocateMonths(fees, sinceIdx, pays);
    const byId = new Map(pays.map((p) => [p.id, p]));
    let paid = 0, discount = 0;
    for (const it of feeItems[mIdx - sinceIdx] ?? []) {
      const p = byId.get(it.paymentId);
      if (!p) continue;
      const total = p.amount + p.discount;
      const cash = total > 0 ? (it.amount * p.amount) / total : 0;
      paid += cash;
      discount += it.amount - cash;
    }
    out.set(st.id, { paid, discount });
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
        pauses: true,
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
      select: { joinedAt: true, leftAt: true, isActive: true, pauses: true, group: { select: FEE_GROUP_SELECT } },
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
  const { months, surplus } = allocateMonths(fees, monthIndex(since), payments);
  return { months, surplus };
}

type AllocPayment = { id: string; amount: number; discount: number; status: string; createdAt: Date };

function allocateMonths(fees: number[], sinceIdx: number, payments: AllocPayment[]): PaymentMonths & { feeItems: { paymentId: string; amount: number }[][] } {
  const key = (m: number) => `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}`;
  const months: PaymentMonth[] = fees.map((fee, i) => ({ month: key(sinceIdx + i), fee, extra: 0, forgiven: 0, covered: 0, items: [] }));
  const feeItems: { paymentId: string; amount: number }[][] = months.map(() => []);
  const posOf = (d: Date) => Math.max(0, Math.min(monthIndex(d) - sinceIdx, months.length - 1));
  const sorted = [...payments].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  for (const p of sorted) {
    if (p.status !== "PAID" && p.amount > 0 && months.length) months[posOf(p.createdAt)].extra += p.amount;
  }

  type Bucket = { pos: number; left: number; fee: boolean };
  const byPos: Bucket[][] = months.map((m, pos) => [
    ...(m.extra > 0 ? [{ pos, left: m.extra, fee: false }] : []),
    ...(m.fee > 0 ? [{ pos, left: m.fee, fee: true }] : []),
  ]);

  for (const p of sorted) {
    if (p.status === "PAID" || p.amount >= 0 || !months.length) continue;
    let rest = -p.amount;
    const own = posOf(p.createdAt);
    const order = [own];
    for (let i = own - 1; i >= 0; i--) order.push(i);
    for (let i = own + 1; i < months.length; i++) order.push(i);
    for (const pos of order) {
      for (const b of byPos[pos]) {
        if (rest <= 0) break;
        const take = Math.min(rest, b.left);
        b.left -= take;
        months[pos].forgiven += take;
        rest -= take;
      }
      if (rest <= 0) break;
    }
  }

  const buckets = byPos.flat();
  const surplus: { paymentId: string; amount: number }[] = [];
  let bi = 0;
  for (const p of sorted) {
    if (p.status !== "PAID") continue;
    let rest = p.amount + p.discount;
    while (rest > 0 && bi < buckets.length) {
      const b = buckets[bi];
      if (b.left <= 0) { bi++; continue; }
      const take = Math.min(rest, b.left);
      b.left -= take;
      rest -= take;
      const m = months[b.pos];
      if (b.fee) {
        m.covered += take;
        const fl = feeItems[b.pos][feeItems[b.pos].length - 1];
        if (fl && fl.paymentId === p.id) fl.amount += take;
        else feeItems[b.pos].push({ paymentId: p.id, amount: take });
      }
      const last = m.items[m.items.length - 1];
      if (last && last.paymentId === p.id) last.amount += take;
      else m.items.push({ paymentId: p.id, amount: take });
    }
    if (rest > 0) surplus.push({ paymentId: p.id, amount: rest });
  }
  return { months, surplus, feeItems };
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
        studentId: true, joinedAt: true, leftAt: true, isActive: true, pauses: true,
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
      if (m >= from && m <= until) fee += enrollmentFeeAt(e, m);
    }
    out.set(st.id, fee > 0 ? fee : enrolledWithFee(enr, m) ? 0 : defaultFee);
  }
  return out;
}
