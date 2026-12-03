import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ROLES } from "@/lib/constants";
import { tr } from "@/lib/tr";
import { Forbidden } from "../../_components/ui";

const ALLOWED: string[] = [ROLES.DIRECTOR, ROLES.DEPUTY_DIRECTOR, ROLES.ROP, ROLES.ADMIN];
const LIMIT = 400;

const p2 = (n: number) => String(n).padStart(2, "0");
const when = (d: Date) => {
  const t = new Date(d.getTime() + 5 * 3600_000);
  return `${p2(t.getUTCDate())}.${p2(t.getUTCMonth() + 1)} ${p2(t.getUTCHours())}:${p2(t.getUTCMinutes())}`;
};
const dur = (s: number) => `${Math.floor(s / 60)}:${p2(s % 60)}`;
const lossPct = (sent: number, lost: number) => (sent + lost > 0 ? (lost / (sent + lost)) * 100 : 0);

export default async function CallAudioPage({ searchParams }: { searchParams: Promise<{ user?: string }> }) {
  const s = await requireSession();
  const L = (uz: string, ru: string, en: string, de: string) => tr(s.locale, { uz, ru, en, de });
  if (!ALLOWED.includes(s.role)) return <Forbidden title={L("Kirish taqiqlangan", "Доступ запрещён", "Access denied", "Zugriff verweigert")} body={L("Bu bo'lim uchun ruxsatingiz yo'q.", "У вас нет доступа к этому разделу.", "You do not have permission for this section.", "Keine Berechtigung für diesen Bereich.")} />;

  const { user } = await searchParams;
  const rows = await prisma.callAudioLog.findMany({
    where: user ? { userId: user } : {},
    orderBy: { createdAt: "desc" },
    take: LIMIT,
    select: { id: true, createdAt: true, direction: true, peer: true, duration: true, micLabel: true, bluetooth: true, packetsSent: true, packetsLost: true, jitterMs: true, rttMs: true, micLevel: true, ext: true, user: { select: { id: true, fullName: true } } },
  });

  const byUser = new Map<string, { name: string; calls: number; bt: number; sent: number; lost: number; mics: Set<string> }>();
  for (const r of rows) {
    const u = byUser.get(r.user.id) ?? { name: r.user.fullName, calls: 0, bt: 0, sent: 0, lost: 0, mics: new Set<string>() };
    u.calls++;
    if (r.bluetooth) u.bt++;
    u.sent += r.packetsSent;
    u.lost += r.packetsLost;
    if (r.micLabel) u.mics.add(r.micLabel);
    byUser.set(r.user.id, u);
  }
  const summary = [...byUser.entries()].sort((a, b) => b[1].calls - a[1].calls);

  const th = "px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500";
  const td = "px-3 py-2.5 align-top";
  const lossTone = (p: number) => (p >= 3 ? "text-rose-600 dark:text-rose-400" : p >= 1 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-slate-100">{L("Qo'ng'iroq ovozi sifati", "Качество звука звонков", "Call audio quality", "Anruf-Audioqualität")}</h1>
        <p className="mt-1 text-sm text-slate-500">{L(
          "Har bir qo'ng'iroqda xodim qaysi mikrofondan gapirgani va ovoz internet orqali qanchalik butun yetib borgani. Bluetooth naushnik va 1% dan ko'p yo'qolgan paket — ovoz buzilishining asosiy sabablari.",
          "Какой микрофон использовал сотрудник и насколько целым дошёл звук. Bluetooth-гарнитура и потери пакетов более 1% — главные причины плохого звука.",
          "Which microphone the staff member used on each call and how intact the audio arrived. Bluetooth headsets and packet loss above 1% are the main causes of bad audio.",
          "Welches Mikrofon pro Anruf verwendet wurde und wie vollständig der Ton ankam. Bluetooth-Headsets und Paketverlust über 1 % sind die Hauptursachen für schlechten Ton.",
        )}</p>
      </div>

      {summary.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {summary.map(([id, u]) => {
            const p = lossPct(u.sent, u.lost);
            return (
              <Link key={id} href={user === id ? "/reports/call-audio" : `/reports/call-audio?user=${id}`} className={`rounded-2xl border bg-white p-4 shadow-card transition hover:border-brand-300 dark:bg-slate-900 ${user === id ? "border-brand-400 dark:border-brand-500/60" : "border-slate-200/70 dark:border-slate-800"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-slate-800 dark:text-slate-100">{u.name}</span>
                  <span className="shrink-0 text-xs text-slate-400">{u.calls} {L("ta", "зв.", "calls", "Anrufe")}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span className={`rounded-md bg-slate-100 px-2 py-0.5 font-semibold dark:bg-white/10 ${lossTone(p)}`}>{L("Yo'qotish", "Потери", "Loss", "Verlust")} {p.toFixed(1)}%</span>
                  {u.bt > 0 && <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">Bluetooth: {u.bt}/{u.calls}</span>}
                </div>
                <div className="mt-2 truncate text-[11px] text-slate-500">{[...u.mics].join(" · ") || "—"}</div>
              </Link>
            );
          })}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="border-b border-slate-200/70 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/50">
              <tr>
                <th className={th}>{L("Vaqt", "Время", "Time", "Zeit")}</th>
                <th className={th}>{L("Xodim", "Сотрудник", "Staff", "Mitarbeiter")}</th>
                <th className={th}>{L("Raqam", "Номер", "Number", "Nummer")}</th>
                <th className={th}>{L("Davomiyligi", "Длит.", "Duration", "Dauer")}</th>
                <th className={th}>{L("Mikrofon", "Микрофон", "Microphone", "Mikrofon")}</th>
                <th className={th}>{L("Yo'qolgan paket", "Потери пакетов", "Packet loss", "Paketverlust")}</th>
                <th className={th}>Jitter</th>
                <th className={th}>{L("Kechikish", "Задержка", "Latency", "Latenz")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-14 text-center text-slate-400">{L("Hali yozuv yo'q. Xodimlar qo'ng'iroq qilgach shu yerda ko'rinadi.", "Записей пока нет. Они появятся после звонков сотрудников.", "No entries yet. They appear after staff calls.", "Noch keine Einträge. Sie erscheinen nach Anrufen.")}</td></tr>
              ) : rows.map((r) => {
                const p = lossPct(r.packetsSent, r.packetsLost);
                return (
                  <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className={`${td} whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300`}>{when(r.createdAt)}</td>
                    <td className={`${td} font-medium text-slate-800 dark:text-slate-100`}>{r.user.fullName}<div className="text-[11px] font-normal text-slate-400">{r.ext ?? ""} · {r.direction === "in" ? L("kiruvchi", "входящий", "incoming", "eingehend") : L("chiquvchi", "исходящий", "outgoing", "ausgehend")}</div></td>
                    <td className={`${td} whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300`}>{r.peer ?? "—"}</td>
                    <td className={`${td} tabular-nums text-slate-600 dark:text-slate-300`}>{dur(r.duration)}</td>
                    <td className={`${td} max-w-[260px]`}>
                      <div className="truncate text-slate-700 dark:text-slate-200" title={r.micLabel ?? ""}>{r.micLabel || "—"}</div>
                      {r.bluetooth && <span className="mt-0.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">Bluetooth</span>}
                      {r.micLevel != null && r.micLevel < 0.02 && <span className="ml-1 mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-white/10">{L("past ovoz", "тихо", "quiet", "leise")}</span>}
                    </td>
                    <td className={`${td} whitespace-nowrap font-semibold tabular-nums ${lossTone(p)}`}>{p.toFixed(1)}% <span className="text-[11px] font-normal text-slate-400">({r.packetsLost})</span></td>
                    <td className={`${td} whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300`}>{r.jitterMs != null ? `${r.jitterMs.toFixed(0)} ms` : "—"}</td>
                    <td className={`${td} whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300`}>{r.rttMs != null ? `${r.rttMs.toFixed(0)} ms` : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
