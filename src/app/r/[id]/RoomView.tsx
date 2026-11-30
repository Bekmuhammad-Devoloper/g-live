import type { ReactNode } from "react";
import type { Locale } from "@/lib/constants";
import type { RoomLesson, RoomSchedule } from "@/lib/roomSchedule";
import { tr } from "@/lib/tr";
import HeroSwap from "./HeroSwap";

// Xona QR yorlig'idan ochiladigan sahifa ko'rinishi: ma'lumot page.tsx dan keladi,
// shu sababli bu komponentni bazasiz (sinov ma'lumotlari bilan) ham chizish mumkin.

export interface RoomNow {
  /** 1 = dushanba … 7 = yakshanba (Toshkent vaqti) */
  dow: number;
  /** kun boshidan beri o'tgan daqiqalar */
  min: number;
  clock: string;
}

export const DAY: Record<Locale, string[]> = {
  uz: ["", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba", "Yakshanba"],
  ru: ["", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"],
  en: ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  de: ["", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"],
};

// dars shu daqiqadan kam vaqtda boshlansa — «tez boshlanadi»
const SOON_MIN = 15;

function dur(min: number, locale: Locale) {
  const h = Math.floor(min / 60), m = min % 60;
  const hs = tr(locale, { uz: "soat", ru: "ч", en: "h", de: "Std." });
  const ms = tr(locale, { uz: "daq", ru: "мин", en: "min", de: "Min." });
  return h ? `${h} ${hs}${m ? ` ${m} ${ms}` : ""}` : `${m} ${ms}`;
}

const PersonIcon = ({ className = "h-3.5 w-3.5" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></svg>
);

// Dars kartasi bannerlari (public/rooms/): vaqt plitkasi va kurs ma'lumoti orqasida.
// Rasm bo'lmasa (yoki yuklanmasa) ustidagi gradient o'zi qoladi — buzilgan rasm belgisi chiqmaydi.
const TIME_BANNER = "url(/rooms/lesson-time.webp)";
const INFO_BANNER = "url(/rooms/lesson-info.webp)";
// vaqt plitkasi rangi dars holatiga qarab (rasm ustidan yarim shaffof)
const TIME_TINT: Record<"past" | "now" | "next" | "later", string> = {
  // banner o'zi firuza (soat va oltin chiziqlar) — ustidan yengil rang, soat ko'rinib tursin
  now: "linear-gradient(160deg, rgba(16,185,129,.72), rgba(4,120,87,.8))",
  next: "linear-gradient(160deg, rgba(8,145,178,.45), rgba(14,116,144,.6))",
  later: "linear-gradient(160deg, rgba(14,116,144,.35), rgba(11,60,77,.6))",
  past: "linear-gradient(160deg, rgba(100,116,139,.82), rgba(71,85,105,.9))",
};

function LessonRow({ l, state, locale }: { l: RoomLesson; state: "past" | "now" | "next" | "later"; locale: Locale }) {
  const frame =
    state === "now" ? "border-emerald-300 dark:border-emerald-500/40"
    : state === "next" ? "border-cyan-300 ring-1 ring-cyan-200 dark:border-cyan-400/40 dark:ring-cyan-400/20"
    : "border-slate-200 dark:border-white/10";
  return (
    <li className={`flex overflow-hidden rounded-2xl border bg-white shadow-sm dark:bg-[#121d33] ${frame} ${state === "past" ? "opacity-60" : ""}`}>
      {/* vaqt: alohida banner ustida oq yozuv */}
      <div
        className="flex w-[74px] shrink-0 flex-col items-center justify-center bg-cover bg-center px-1 py-3 text-white"
        style={{ backgroundImage: `${TIME_TINT[state]}, ${TIME_BANNER}` }}
      >
        <div className={`text-[18px] font-extrabold leading-tight tabular-nums drop-shadow-sm ${state === "past" ? "line-through decoration-white/60" : ""}`}>{l.start}</div>
        <div className="mt-0.5 h-px w-6 bg-white/40" />
        <div className="mt-0.5 text-[12px] font-semibold tabular-nums text-white/80">{l.end}</div>
      </div>

      {/* kurs ma'lumoti: o'z banneri, yozuv o'qilishi uchun chapdan oq/qorong'i parda */}
      <div className="relative min-w-0 flex-1 bg-cover bg-right" style={{ backgroundImage: INFO_BANNER }}>
        <div className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${state === "now" ? "from-emerald-50 via-emerald-50/90 to-emerald-50/55 dark:from-[#0f2a2a] dark:via-[#0f2a2a]/90 dark:to-[#0f2a2a]/60" : "from-white via-white/90 to-white/55 dark:from-[#121d33] dark:via-[#121d33]/92 dark:to-[#121d33]/75"}`} />
        <div className="relative p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 text-[15px] font-bold leading-snug text-slate-900 dark:text-slate-100">{l.group}</div>
            {state === "now" && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-bold text-white">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                {tr(locale, { uz: "Hozir", ru: "Сейчас", en: "Now", de: "Jetzt" })}
              </span>
            )}
            {state === "next" && (
              <span className="shrink-0 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-bold text-cyan-800 shadow-sm dark:bg-[#0b3c4d] dark:text-cyan-300">
                {tr(locale, { uz: "Keyingi", ru: "Следующее", en: "Next", de: "Als Nächstes" })}
              </span>
            )}
          </div>
          {l.course && (
            <span className="mt-1 inline-block max-w-full truncate rounded-md bg-[#0e7490]/10 px-1.5 py-0.5 text-[12px] font-semibold text-[#0e7490] dark:bg-cyan-400/10 dark:text-cyan-300">{l.course}</span>
          )}
          {l.teacher && (
            <div className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-slate-600 dark:text-slate-300">
              <PersonIcon />
              <span className="truncate">{l.teacher}</span>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

const DIAL = { cx: 130, cy: 124, r: 90, w: 16 };
const CAP_DEG = ((DIAL.w / 2) / DIAL.r) * (180 / Math.PI);

const polar = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: DIAL.cx + r * Math.sin(a), y: DIAL.cy - r * Math.cos(a) };
};

const arcPath = (a1: number, a2: number, r = DIAL.r) => {
  const p = polar(a1, r), q = polar(a2, r);
  return `M${p.x.toFixed(2)} ${p.y.toFixed(2)}A${r} ${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${q.x.toFixed(2)} ${q.y.toFixed(2)}`;
};

const hm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

function freeWindows(lessons: RoomLesson[], from: number, to: number): [number, number][] {
  const out: [number, number][] = [];
  let cur = from;
  for (const l of [...lessons].sort((a, b) => a.startMin - b.startMin)) {
    if (Math.min(l.startMin, to) - cur >= 30) out.push([cur, Math.min(l.startMin, to)]);
    cur = Math.max(cur, l.endMin);
  }
  if (to - cur >= 30) out.push([cur, to]);
  return out;
}

function DayDial({ lessons, now, locale }: { lessons: RoomLesson[]; now: RoomNow; locale: Locale }) {
  if (!lessons.length) return null;
  const from = Math.min(8 * 60, Math.floor(lessons[0].startMin / 60) * 60);
  const to = Math.max(21 * 60, Math.ceil(Math.max(...lessons.map((l) => l.endMin)) / 60) * 60);
  const ang = (m: number) => -135 + (270 * (Math.min(Math.max(m, from), to) - from)) / (to - from);
  const nowInside = now.min >= from && now.min <= to;
  const nowA = ang(now.min);
  const busyMin = lessons.reduce((n, l) => n + (l.endMin - l.startMin), 0);
  const load = Math.round((busyMin / (to - from)) * 100);
  const n = lessons.length;
  const hours: number[] = [];
  for (let h = from / 60; h <= to / 60; h++) hours.push(h);
  const windows = freeWindows(lessons, from, to).filter(([, e]) => e > now.min).slice(0, 4);
  const label = tr(locale, { uz: "Bugungi bandlik", ru: "Занятость сегодня", en: "Today's occupancy", de: "Belegung heute" });
  const arc = (l: RoomLesson) => {
    const a1 = ang(l.startMin) + CAP_DEG + 1, a2 = ang(l.endMin) - CAP_DEG - 1;
    return a2 > a1 ? [a1, a2] : [(a1 + a2) / 2, (a1 + a2) / 2 + 0.01];
  };
  const legend: [string, string][] = [
    ["bg-gradient-to-br from-cyan-400 to-[#0e7490]", tr(locale, { uz: "Dars", ru: "Занятие", en: "Class", de: "Stunde" })],
    ["bg-gradient-to-br from-emerald-300 to-emerald-600", tr(locale, { uz: "Hozir", ru: "Сейчас", en: "Now", de: "Jetzt" })],
    ["bg-slate-300 dark:bg-[#2b3852]", tr(locale, { uz: "Tugagan", ru: "Прошло", en: "Done", de: "Vorbei" })],
  ];
  return (
    <div className="mt-3 rounded-2xl bg-white p-4 shadow-sm dark:bg-[#121d33] dark:ring-1 dark:ring-white/5" aria-label={label}>
      <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">{label}</div>

      <svg viewBox="0 0 260 222" className="mx-auto mt-1 block w-full max-w-[280px]" role="img" aria-label={`${label}: ${load}%`}>
        <defs>
          <linearGradient id="gl-dial-later" gradientUnits="userSpaceOnUse" x1="40" y1="20" x2="220" y2="210">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#0891b2" />
          </linearGradient>
          <linearGradient id="gl-dial-live" gradientUnits="userSpaceOnUse" x1="40" y1="20" x2="220" y2="210">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
          <linearGradient id="gl-dial-now" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fb7185" />
            <stop offset="100%" stopColor="#e11d48" />
          </linearGradient>
        </defs>

        <path d={arcPath(-135, 135)} fill="none" strokeWidth={DIAL.w} strokeLinecap="round" className="stroke-slate-100 dark:stroke-[#0b1426]" />
        <path d={arcPath(-135, 135, 72)} fill="none" strokeWidth={3} strokeLinecap="round" className="stroke-slate-100 dark:stroke-white/[0.05]" />
        {now.min > from && <path d={arcPath(-135, Math.max(nowA, -134.9), 72)} fill="none" strokeWidth={3} strokeLinecap="round" className="stroke-rose-300 dark:stroke-rose-500/50" />}

        {hours.map((h) => {
          const a = ang(h * 60);
          const major = (h * 60 - from) % 120 === 0;
          const p = polar(a, 101), q = polar(a, major ? 107 : 104), t = polar(a, 117);
          return (
            <g key={h}>
              <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} strokeWidth={major ? 1.6 : 1} strokeLinecap="round" className={major ? "stroke-slate-300 dark:stroke-slate-600" : "stroke-slate-200 dark:stroke-slate-700"} />
              {major && (
                <text x={t.x} y={t.y} textAnchor="middle" dominantBaseline="central" className="fill-slate-400 text-[10px] font-semibold tabular-nums dark:fill-slate-500">
                  {String(h).padStart(2, "0")}
                </text>
              )}
            </g>
          );
        })}

        {lessons.map((l, i) => {
          const done = l.endMin <= now.min;
          const live = !done && l.startMin <= now.min;
          const [a1, a2] = arc(l);
          const title = <title>{`${l.start}–${l.end} · ${l.group}`}</title>;
          if (live) {
            const mid = Math.min(Math.max(nowA, a1), a2);
            return (
              <g key={i} className="drop-shadow-[0_0_6px_rgba(16,185,129,.55)]">
                {title}
                <path d={arcPath(a1, a2)} fill="none" strokeWidth={DIAL.w} strokeLinecap="round" stroke="url(#gl-dial-live)" opacity={0.4} />
                <path d={arcPath(a1, Math.max(mid, a1 + 0.01))} fill="none" strokeWidth={DIAL.w} strokeLinecap="round" stroke="url(#gl-dial-live)" />
              </g>
            );
          }
          return (
            <path key={i} d={arcPath(a1, a2)} fill="none" strokeWidth={DIAL.w} strokeLinecap="round" stroke={done ? undefined : "url(#gl-dial-later)"} className={done ? "stroke-slate-300 dark:stroke-[#2b3852]" : ""}>
              {title}
            </path>
          );
        })}

        {nowInside && (() => {
          const p = polar(nowA, 72), q = polar(nowA, 105);
          return (
            <g className="drop-shadow-[0_0_4px_rgba(244,63,94,.6)]">
              <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} strokeWidth={2.5} strokeLinecap="round" className="stroke-rose-500" />
              <circle cx={p.x} cy={p.y} r={4.5} strokeWidth={2} className="fill-rose-500 stroke-white dark:stroke-[#121d33]" />
            </g>
          );
        })()}

        <text x={DIAL.cx} y={DIAL.cy - 8} textAnchor="middle" dominantBaseline="central" className="fill-slate-900 text-[40px] font-extrabold tabular-nums tracking-tight dark:fill-white">
          {load}<tspan className="fill-slate-400 text-[20px] font-bold dark:fill-slate-500">%</tspan>
        </text>
        <text x={DIAL.cx} y={DIAL.cy + 22} textAnchor="middle" dominantBaseline="central" className="fill-slate-600 text-[12px] font-bold dark:fill-slate-300">
          {dur(busyMin, locale)} {tr(locale, { uz: "band", ru: "занято", en: "busy", de: "belegt" })}
        </text>
        <text x={DIAL.cx} y={DIAL.cy + 39} textAnchor="middle" dominantBaseline="central" className="fill-slate-400 text-[11px] font-semibold dark:fill-slate-500">
          {tr(locale, { uz: `${n} ta dars`, ru: `занятий: ${n}`, en: `${n} ${n === 1 ? "class" : "classes"}`, de: `${n} Std.` })}
        </text>

        {nowInside && (
          <g>
            <rect x={DIAL.cx - 30} y={190} width={60} height={22} rx={11} fill="url(#gl-dial-now)" />
            <text x={DIAL.cx} y={201} textAnchor="middle" dominantBaseline="central" className="fill-white text-[11px] font-bold tabular-nums">
              {now.clock}
            </text>
          </g>
        )}
      </svg>

      <div className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        {legend.map(([tone, text]) => (
          <span key={text} className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${tone}`} />
            {text}
          </span>
        ))}
      </div>

      {now.min < to && (
        <div className="mt-4 border-t border-slate-100 pt-3 dark:border-white/5">
          <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
            {tr(locale, { uz: "Bo'sh vaqtlar", ru: "Свободное время", en: "Free slots", de: "Freie Zeiten" })}
          </div>
          {windows.length ? (
            <div className="flex flex-wrap gap-1.5">
              {windows.map(([s, e]) => {
                const cur = s <= now.min;
                return (
                  <span
                    key={s}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[12px] font-bold tabular-nums ${cur ? "bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-[0_6px_14px_-6px_rgba(16,185,129,.8)]" : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20"}`}
                  >
                    {cur && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />}
                    {cur
                      ? tr(locale, { uz: `${hm(e)} gacha`, ru: `до ${hm(e)}`, en: `until ${hm(e)}`, de: `bis ${hm(e)}` })
                      : `${hm(s)}–${hm(e)}`}
                    <span className="font-semibold opacity-70">{dur(e - Math.max(s, now.min), locale)}</span>
                  </span>
                );
              })}
            </div>
          ) : (
            <div className="text-[13px] font-medium text-slate-400">
              {tr(locale, { uz: "Bugun bo'sh vaqt qolmadi", ru: "Сегодня свободного времени больше нет", en: "No free time left today", de: "Heute keine freie Zeit mehr" })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const LIVE_BANNER = "url(/rooms/live-banner.webp)";

function LiveHero({ lesson, now, locale }: { lesson: RoomLesson; now: RoomNow; locale: Locale }) {
  const done = Math.round(((now.min - lesson.startMin) / (lesson.endMin - lesson.startMin)) * 100);
  const left = lesson.endMin - now.min;
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-500 to-emerald-700 p-5 text-white shadow-lg">
      <div className="pointer-events-none absolute inset-0 bg-cover bg-right" style={{ backgroundImage: LIVE_BANNER }} />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-emerald-800/75 via-emerald-700/30 via-45% to-transparent to-75%" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-emerald-950/45 via-transparent to-transparent" />
      <div className="relative flex h-full flex-col">
        <div className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-950/30 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] ring-1 ring-white/25 backdrop-blur-sm">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#fff]/80" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#fff]" />
          </span>
          {tr(locale, { uz: "Hozir dars ketmoqda", ru: "Сейчас идёт занятие", en: "Class in progress", de: "Unterricht läuft" })}
        </div>
        <div className="mt-3 break-words text-[26px] font-extrabold leading-tight [text-shadow:0_2px_10px_rgba(2,44,34,.65)]">{lesson.group}</div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] font-semibold">
          {lesson.course && <span className="rounded-full bg-emerald-950/30 px-2.5 py-1 ring-1 ring-white/20 backdrop-blur-sm">{lesson.course}</span>}
          {lesson.teacher && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-950/30 px-2.5 py-1 ring-1 ring-white/20 backdrop-blur-sm">
              <PersonIcon />
              {lesson.teacher}
            </span>
          )}
        </div>
        <div className="mt-auto pt-5">
          <div className="flex items-baseline justify-between gap-2 text-[12px] font-semibold [text-shadow:0_1px_6px_rgba(2,44,34,.75)]">
            <span className="tabular-nums text-white/90">{lesson.start}–{lesson.end}</span>
            <span className="text-white/90">
              {tr(locale, { uz: `Tugashiga ${dur(left, "uz")}`, ru: `До конца ${dur(left, "ru")}`, en: `Ends in ${dur(left, "en")}`, de: `Endet in ${dur(left, "de")}` })}
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-emerald-950/30 ring-1 ring-inset ring-white/15">
            <div className="h-full rounded-full bg-gradient-to-r from-white/80 to-white shadow-[0_0_10px_rgba(255,255,255,.6)]" style={{ width: `${Math.min(Math.max(done, 2), 100)}%` }} />
          </div>
        </div>
      </div>
    </section>
  );
}

function StatusCard({ next, laterDay, now, locale }: {
  next: RoomLesson | null;
  laterDay: { dow: number; lesson: RoomLesson } | null;
  now: RoomNow;
  locale: Locale;
}) {
  const soon = next !== null && next.startMin - now.min <= SOON_MIN;
  const upcoming = next ?? laterDay?.lesson ?? null;
  return (
    <section className={`mt-4 rounded-3xl p-4 shadow-sm ${soon ? "bg-amber-50 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:ring-amber-500/30" : "bg-white dark:bg-[#121d33] dark:ring-1 dark:ring-white/5"}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          {tr(locale, { uz: "Hozir bo'sh", ru: "Сейчас свободно", en: "Free now", de: "Jetzt frei" })}
        </div>
        {next && (
          <span className={`rounded-full px-2.5 py-1 text-[12px] font-bold tabular-nums ${soon ? "bg-amber-500 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
            {soon
              ? tr(locale, { uz: `${dur(next.startMin - now.min, "uz")} da boshlanadi`, ru: `через ${dur(next.startMin - now.min, "ru")}`, en: `in ${dur(next.startMin - now.min, "en")}`, de: `in ${dur(next.startMin - now.min, "de")}` })
              : tr(locale, { uz: `${dur(next.startMin - now.min, "uz")} qoldi`, ru: `через ${dur(next.startMin - now.min, "ru")}`, en: `in ${dur(next.startMin - now.min, "en")}`, de: `in ${dur(next.startMin - now.min, "de")}` })}
          </span>
        )}
      </div>

      {upcoming ? (
        <div className="mt-3 flex items-center gap-3">
          <div className="w-[60px] shrink-0 rounded-2xl bg-slate-900 py-2 text-center text-white dark:bg-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wider text-white/60">
              {next ? tr(locale, { uz: "Bugun", ru: "Сегодня", en: "Today", de: "Heute" }) : laterDay && laterDay.dow === (now.dow % 7) + 1 ? tr(locale, { uz: "Ertaga", ru: "Завтра", en: "Tomorrow", de: "Morgen" }) : laterDay ? DAY[locale][laterDay.dow].slice(0, 3) : ""}
            </div>
            <div className="text-[17px] font-extrabold tabular-nums leading-tight">{upcoming.start}</div>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {next
                ? tr(locale, { uz: "Keyingi dars", ru: "Следующее занятие", en: "Next class", de: "Nächste Stunde" })
                : tr(locale, { uz: "Bugun boshqa dars yo'q · keyingisi", ru: "Сегодня больше нет · следующее", en: "No more today · next", de: "Heute keine mehr · nächste" })}
            </div>
            <div className="truncate text-[16px] font-extrabold leading-snug text-slate-900 dark:text-slate-100">{upcoming.group}</div>
            {upcoming.teacher && (
              <div className="mt-0.5 flex items-center gap-1.5 text-[13px] font-medium text-slate-500 dark:text-slate-400">
                <PersonIcon />
                <span className="truncate">{upcoming.teacher}</span>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-1.5 text-[15px] font-semibold text-slate-700 dark:text-slate-200">
          {tr(locale, { uz: "Bu xonada hafta davomida dars yo'q", ru: "На этой неделе занятий нет", en: "No classes this week", de: "Diese Woche keine Stunden" })}
        </div>
      )}
    </section>
  );
}

export default function RoomView({ room, locale, now, logo, brandName }: { room: RoomSchedule; locale: Locale; now: RoomNow; logo: ReactNode; brandName: string }) {
  const today = room.days[now.dow];
  const current = today.find((l) => l.startMin <= now.min && now.min < l.endMin) ?? null;
  const next = today.find((l) => l.startMin > now.min) ?? null;
  const weekTotal = room.days.reduce((n, d) => n + d.length, 0);
  // ertadan boshlab qolgan kunlar (bugun yuqorida alohida)
  const order = [1, 2, 3, 4, 5, 6].map((k) => ((now.dow - 1 + k) % 7) + 1);
  const laterDow = next ? null : order.find((d) => room.days[d].length > 0) ?? null;
  const laterDay = laterDow ? { dow: laterDow, lesson: room.days[laterDow][0] } : null;
  const tomorrow = (now.dow % 7) + 1;

  const roomHero = (
    <section className="relative overflow-hidden rounded-3xl bg-[#0e7490] p-5 text-white shadow-lg">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/rooms/room-banner.webp" alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0b5d73]/70 via-[#0e7490]/25 via-45% to-transparent to-70%" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b3c4d]/55 via-transparent to-transparent" />
      <div className="relative">
      <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/75">{tr(locale, { uz: "Xona", ru: "Кабинет", en: "Room", de: "Raum" })}</div>
      <h1 className="mt-1 break-words text-[34px] font-extrabold leading-tight">{room.name}</h1>
      <div className="mt-3 flex flex-wrap gap-2 text-[12px] font-semibold">
        {room.capacity > 0 && <span className="rounded-full bg-[#0b3c4d]/55 px-2.5 py-1 ring-1 ring-white/20 backdrop-blur-sm">{room.capacity} {tr(locale, { uz: "o'rin", ru: "мест", en: "seats", de: "Plätze" })}</span>}
        {room.branch && <span className="rounded-full bg-[#0b3c4d]/55 px-2.5 py-1 ring-1 ring-white/20 backdrop-blur-sm">{room.branch}</span>}
        <span className="rounded-full bg-[#0b3c4d]/55 px-2.5 py-1 ring-1 ring-white/20 backdrop-blur-sm">{weekTotal} {tr(locale, { uz: "dars/hafta", ru: "занятий/нед.", en: "lessons/week", de: "Stunden/Woche" })}</span>
      </div>
      {room.responsible && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/10 p-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/20"><PersonIcon className="h-5 w-5" /></span>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-white/65">{tr(locale, { uz: "Mas'ul", ru: "Ответственный", en: "Responsible", de: "Verantwortlich" })}</div>
            <div className="truncate text-[15px] font-bold">{room.responsible}</div>
          </div>
        </div>
      )}
      </div>
    </section>
  );

  return (
    <main className="min-h-dvh bg-slate-100 pb-10 dark:bg-[#0b1426]">
      <div className="mx-auto max-w-md px-4 pt-[max(1.25rem,calc(env(safe-area-inset-top)+0.75rem))]">
        <div className="flex items-center justify-between gap-3">
          {logo}
          <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-semibold tabular-nums text-slate-500 shadow-sm dark:bg-slate-900 dark:text-slate-400">
            {DAY[locale][now.dow]} · {now.clock}
          </span>
        </div>

        <HeroSwap
          labels={[tr(locale, { uz: "Xona", ru: "Кабинет", en: "Room", de: "Raum" }), tr(locale, { uz: "Hozirgi dars", ru: "Текущее занятие", en: "Current class", de: "Aktuelle Stunde" })]}
          live={current ? <LiveHero lesson={current} now={now} locale={locale} /> : null}
          room={roomHero}
        />

        {!current && <StatusCard next={next} laterDay={laterDay} now={now} locale={locale} />}
        <DayDial lessons={today} now={now} locale={locale} />

        <h2 className="mb-2 mt-6 px-1 text-[13px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {tr(locale, { uz: "Bugungi darslar", ru: "Занятия сегодня", en: "Today's classes", de: "Heutige Stunden" })} · {today.length}
        </h2>
        {today.length ? (
          <ul className="space-y-2">
            {today.map((l, i) => (
              <LessonRow key={`${l.group}-${i}`} l={l} locale={locale} state={l === current ? "now" : l.endMin <= now.min ? "past" : l === next ? "next" : "later"} />
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
            {tr(locale, { uz: "Bugun bu xonada dars yo'q", ru: "Сегодня в этом кабинете нет занятий", en: "No classes in this room today", de: "Heute keine Stunden in diesem Raum" })}
          </div>
        )}

        <h2 className="mb-2 mt-6 px-1 text-[13px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {tr(locale, { uz: "Haftalik jadval", ru: "Расписание на неделю", en: "Weekly schedule", de: "Wochenplan" })}
        </h2>
        <div className="space-y-2">
          {order.map((d) => {
            const list = room.days[d];
            const empty = list.length === 0;
            return (
              <details key={d} className={`group rounded-2xl bg-white shadow-sm dark:bg-[#121d33] dark:ring-1 dark:ring-white/5 ${empty ? "opacity-60" : ""}`}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5">
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-[15px] font-bold text-slate-800 dark:text-slate-100">
                      {DAY[locale][d]}
                      {d === tomorrow && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          {tr(locale, { uz: "Ertaga", ru: "Завтра", en: "Tomorrow", de: "Morgen" })}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] font-medium tabular-nums text-slate-400">
                      {empty ? tr(locale, { uz: "Dars yo'q", ru: "Занятий нет", en: "No classes", de: "Keine Stunden" }) : list.map((l) => l.start).join(" · ")}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {!empty && <span className="rounded-full bg-[#0e7490]/10 px-2 py-0.5 text-xs font-bold text-[#0e7490] dark:bg-cyan-400/15 dark:text-cyan-300">{list.length}</span>}
                    <svg viewBox="0 0 24 24" className="h-4 w-4 text-slate-400 transition group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg>
                  </span>
                </summary>
                <div className="border-t border-slate-100 px-3 pb-3 pt-2 dark:border-slate-800">
                  {empty ? (
                    <div className="py-3 text-center text-sm text-slate-400">{tr(locale, { uz: "Dars yo'q", ru: "Занятий нет", en: "No classes", de: "Keine Stunden" })}</div>
                  ) : (
                    <ul className="space-y-2">
                      {list.map((l, i) => <LessonRow key={`${l.group}-${i}`} l={l} locale={locale} state="later" />)}
                    </ul>
                  )}
                </div>
              </details>
            );
          })}
        </div>

        <p className="mt-8 text-center text-xs text-slate-400">{brandName}</p>
      </div>
    </main>
  );
}
