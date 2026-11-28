"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import type { Locale } from "@/lib/constants";
import { tr } from "@/lib/tr";
import BrandLogo, { type BrandView } from "@/app/BrandLogo";
import BrandedQr from "@/app/(app)/_components/BrandedQr";

export interface LabelRoom {
  id: string;
  name: string;
  capacity: number;
  branch: string | null;
  responsible: string | null;
  url: string;
  modules: string;
  size: number;
}

type Format = "a6" | "a5";

const INK = "#0f172a";
const MUTED = "#64748b";
const ORANGE = "#ea580c";
const EMBER = "linear-gradient(120deg, #e11d2b 0%, #f26a21 55%, #f7a51c 100%)";
const HERO = [
  "radial-gradient(75% 95% at 108% -8%, rgba(247,124,40,0.62) 0%, rgba(247,124,40,0.18) 38%, rgba(247,124,40,0) 62%)",
  "radial-gradient(70% 85% at -12% 112%, rgba(225,29,43,0.42) 0%, rgba(225,29,43,0) 60%)",
  "linear-gradient(158deg, #1b2335 0%, #111827 46%, #0a0f1c 100%)",
].join(", ");

function splitName(name: string): { num: string | null; word: string } {
  const m = name.match(/\d+/);
  if (!m) return { num: null, word: name.trim() };
  const word = name.replace(m[0], " ").replace(/[#№\-–—_.]+/g, " ").replace(/\s+/g, " ").trim();
  return { num: m[0], word };
}

const numScale = (num: string, s: [number, number, number]) => (num.length <= 1 ? s[0] : num.length === 2 ? s[1] : s[2]);
const wordScale = (w: string) => {
  const n = Math.max(...w.split(/\s+/).map((p) => p.length));
  return n <= 6 ? 1 : n <= 9 ? 0.8 : n <= 13 ? 0.64 : 0.5;
};

function chunk<T>(list: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
  return out;
}

const Svg = ({ d, size, color, width = 2 }: { d: ReactNode; size: string; color: string; width?: number }) => (
  <svg viewBox="0 0 24 24" style={{ width: size, height: size, flexShrink: 0 }} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const ICON = {
  seats: <><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><path d="M16 5.3a3.2 3.2 0 0 1 0 5.4M18 19a5.5 5.5 0 0 0-2.4-4.5" /></>,
  pin: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></>,
  user: <><circle cx="12" cy="8" r="3.6" /><path d="M5 20a7 7 0 0 1 14 0" /></>,
  scan: <><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" /><path d="M7.5 12h9" /></>,
  phone: <><rect x="6.5" y="2.5" width="11" height="19" rx="2.6" /><path d="M10.5 18.5h3" /></>,
};

function FlagStripe({ style }: { style?: CSSProperties }) {
  const seg = (c: string) => <span style={{ flex: 1, background: c }} />;
  return (
    <div style={{ display: "flex", height: "1.5mm", flexShrink: 0, ...style }}>
      {seg("#1c1c1c")}{seg("#dd0000")}{seg("#ffce00")}
    </div>
  );
}

function HeroBg({ mark, size, right, bottom }: { mark: string; size: number; right: string; bottom: string }) {
  return (
    <>
      <span style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(rgba(255,255,255,0.13) 0.2mm, transparent 0.26mm)", backgroundSize: "2.6mm 2.6mm", WebkitMaskImage: "linear-gradient(200deg, #000 0%, transparent 70%)", maskImage: "linear-gradient(200deg, #000 0%, transparent 70%)" }} />
      <span aria-hidden style={{ position: "absolute", right, bottom, fontSize: `${size}mm`, fontWeight: 900, lineHeight: 1, letterSpacing: "-0.06em", color: "transparent", WebkitTextStroke: "0.32mm rgba(255,255,255,0.13)", userSelect: "none", whiteSpace: "nowrap" }}>{mark}</span>
      <span style={{ position: "absolute", left: 0, right: 0, top: 0, height: "0.35mm", background: "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.35) 50%, rgba(255,255,255,0) 100%)" }} />
    </>
  );
}

function GlassPill({ children, size }: { children: ReactNode; size: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: `${size * 0.45}mm`, maxWidth: "100%", borderRadius: "99mm", background: "rgba(255,255,255,0.09)", border: "0.25mm solid rgba(255,255,255,0.18)", padding: `${size * 0.38}mm ${size * 0.95}mm ${size * 0.38}mm ${size * 0.75}mm`, fontSize: `${size}mm`, fontWeight: 700, color: "rgba(255,255,255,0.92)", whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

function Overline({ children, size }: { children: ReactNode; size: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: `${size * 0.7}mm`, fontSize: `${size}mm`, fontWeight: 800, letterSpacing: "0.24em", textTransform: "uppercase", color: "#fdba74" }}>
      <span style={{ width: `${size * 2.2}mm`, height: "0.6mm", borderRadius: "1mm", background: EMBER }} />
      {children}
    </span>
  );
}

function Title({ r, text, numBase, wordBase, stack, scales = [1, 0.8, 0.58] }: { r: LabelRoom; text: Text; numBase: number; wordBase: number; stack?: boolean; scales?: [number, number, number] }) {
  const { num, word } = splitName(r.name);
  if (!num) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: `${wordBase * 0.5}mm` }}>
        <Overline size={wordBase * 0.42}>{text.room}</Overline>
        <div style={{ fontSize: `${wordBase * 2.3 * wordScale(r.name)}mm`, fontWeight: 900, lineHeight: 0.98, letterSpacing: "-0.035em", overflowWrap: "break-word", color: "#fff" }}>{r.name}</div>
      </div>
    );
  }
  const w = word || text.room;
  const ws = wordScale(w);
  const numEl = <span style={{ fontSize: `${numBase * numScale(num, scales)}mm`, fontWeight: 900, lineHeight: 0.76, letterSpacing: "-0.07em", color: "#fff" }}>{num}</span>;
  const wordEl = <span style={{ fontSize: `${wordBase * ws}mm`, fontWeight: 800, letterSpacing: ws < 1 ? "0.1em" : "0.2em", textTransform: "uppercase", lineHeight: 1.08, color: "#fff", overflowWrap: "break-word" }}>{w}</span>;
  if (stack) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: `${numBase * 0.1}mm` }}>
        {numEl}
        <span style={{ display: "flex", alignItems: "center", gap: `${wordBase * 0.45}mm`, minWidth: 0 }}>
          <span style={{ width: `${wordBase * 1.5}mm`, height: "0.9mm", flexShrink: 0, borderRadius: "1mm", background: EMBER }} />
          {wordEl}
        </span>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: `${numBase * 0.09}mm` }}>
      {numEl}
      <span style={{ display: "flex", flexDirection: "column", gap: `${wordBase * 0.32}mm`, paddingBottom: `${numBase * 0.012}mm`, minWidth: 0 }}>
        {wordEl}
        <span style={{ width: `${wordBase * 2.6}mm`, height: "0.9mm", borderRadius: "1mm", background: EMBER }} />
      </span>
    </div>
  );
}

function QrCard({ r, mark, mm, label, labelSize }: { r: LabelRoom; mark: string; mm: number; label: string; labelSize: number }) {
  const pad = mm * 0.065;
  return (
    <div style={{ position: "relative", borderRadius: `${mm * 0.11}mm`, background: "#fff", padding: `${pad}mm`, boxShadow: "0 3.2mm 8mm rgba(15,23,42,0.20), 0 0.8mm 2mm rgba(15,23,42,0.10), 0 0 0 0.25mm rgba(15,23,42,0.06)" }}>
      <BrandedQr modules={r.modules} size={r.size} px={Math.round(mm * 14)} logoSrc={mark} className="block" />
      <style>{`.gl-q${mm} canvas{width:${mm}mm;height:${mm}mm}`}</style>
      <span style={{ position: "absolute", left: "50%", top: 0, transform: "translate(-50%, -52%)", display: "inline-flex", alignItems: "center", gap: `${labelSize * 0.55}mm`, borderRadius: "99mm", background: EMBER, color: "#fff", padding: `${labelSize * 0.5}mm ${labelSize * 1.25}mm ${labelSize * 0.5}mm ${labelSize * 1}mm`, fontSize: `${labelSize}mm`, fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase", whiteSpace: "nowrap", boxShadow: "0 0 0 0.8mm #fff, 0 1mm 2.4mm rgba(225,29,43,0.35)" }}>
        <Svg d={ICON.scan} size={`${labelSize * 1.35}mm`} color="#fff" width={2.4} />
        {label}
      </span>
    </div>
  );
}

function Chip({ icon, children, size }: { icon: ReactNode; children: ReactNode; size: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: `${size * 0.45}mm`, minWidth: 0, maxWidth: "100%", borderRadius: "99mm", background: "#f5f6f8", border: "0.25mm solid #e6e8ec", padding: `${size * 0.42}mm ${size * 1.05}mm ${size * 0.42}mm ${size * 0.8}mm`, fontSize: `${size}mm`, fontWeight: 700, color: "#1e293b" }}>
      <Svg d={icon} size={`${size * 1.3}mm`} color={ORANGE} width={2.2} />
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{children}</span>
    </span>
  );
}

export default function RoomLabels({ rooms, brand, mark, locale }: { rooms: LabelRoom[]; brand: BrandView; mark: string; locale: Locale }) {
  const [format, setFormat] = useState<Format>("a6");
  const perPage = format === "a6" ? 4 : 2;
  const pages = chunk(rooms, perPage);
  const T = (uz: string, ru: string, en: string, de: string) => tr(locale, { uz, ru, en, de });
  const text: Text = {
    room: T("Xona", "Кабинет", "Room", "Raum"),
    scan: T("Skanerlang", "Сканируйте", "Scan me", "Scannen"),
    headline: T("Dars jadvali telefoningizda", "Расписание занятий в телефоне", "Class schedule on your phone", "Stundenplan auf dem Handy"),
    sub: T("Bugungi darslar · mas'ul · haftalik jadval", "Занятия сегодня · ответственный · неделя", "Today's classes · person in charge · week", "Heutige Stunden · Verantwortlich · Woche"),
    seats: (n: number) => T(`${n} o'rin`, `${n} мест`, `${n} seats`, `${n} Plätze`),
    resp: T("Mas'ul", "Ответственный", "In charge", "Verantwortlich"),
    capacity: T("Sig'imi", "Вместимость", "Capacity", "Kapazität"),
    branch: T("Filial", "Филиал", "Branch", "Filiale"),
  };

  return (
    <div className="min-h-dvh pb-10 print:pb-0" style={{ background: "#e8ebf0" }}>
      <style>{`
        @page { size: A4; margin: 0; }
        @media print {
          html, body { background: #fff !important; }
          .gl-sheet { box-shadow: none !important; margin: 0 !important; break-after: page; }
          .gl-sheet:last-child { break-after: auto; }
          .gl-cut { border-color: transparent !important; }
        }
        .gl-sheet, .gl-sheet * { -webkit-print-color-adjust: exact; print-color-adjust: exact; box-sizing: border-box; }
        .gl-sheet { font-family: var(--font-sans); font-feature-settings: "tnum" 1, "cv11" 1, "ss01" 1; -webkit-font-smoothing: antialiased; }
      `}</style>

      <div className="sticky top-0 z-10 border-b px-4 py-3 backdrop-blur print:hidden" style={{ background: "rgba(255,255,255,0.92)", borderColor: "#dde1e7", color: INK }}>
        <div className="mx-auto flex max-w-[210mm] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/rooms" className="rounded-xl border px-3 py-1.5 text-sm font-medium transition hover:bg-slate-50" style={{ borderColor: "#e2e8f0", color: "#475569" }}>← {T("Xonalar", "Кабинеты", "Rooms", "Räume")}</Link>
            <div>
              <div className="text-sm font-bold">{T("QR yorliqlar", "QR-таблички", "QR labels", "QR-Schilder")}</div>
              <div className="text-xs" style={{ color: MUTED }}>{rooms.length} {T("ta xona", "кабинетов", "rooms", "Räume")} · {pages.length} {T("varaq", "лист.", "sheets", "Blatt")} A4</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-xl p-1" style={{ background: "#f1f3f6" }}>
              {(["a6", "a5"] as Format[]).map((f) => (
                <button key={f} type="button" onClick={() => setFormat(f)} className="rounded-lg px-3 py-1.5 text-xs font-semibold transition" style={format === f ? { background: INK, color: "#fff", boxShadow: "0 1px 3px rgba(15,23,42,0.25)" } : { color: MUTED }}>
                  {f === "a6" ? T("O'rta · A6 (4 ta)", "Средний · A6 (4 шт)", "Medium · A6 (4)", "Mittel · A6 (4)") : T("Katta · A5 (2 ta)", "Большой · A5 (2 шт)", "Large · A5 (2)", "Groß · A5 (2)")}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => window.print()} disabled={!rooms.length} className="rounded-xl px-4 py-2 text-sm font-semibold transition hover:brightness-110 disabled:opacity-50" style={{ background: EMBER, color: "#fff", boxShadow: "0 4px 14px rgba(226,64,36,0.35)" }}>
              {T("Chop etish", "Печать", "Print", "Drucken")}
            </button>
          </div>
        </div>
      </div>

      {rooms.length === 0 ? (
        <div className="py-24 text-center text-sm" style={{ color: MUTED }}>{T("Xona topilmadi", "Кабинеты не найдены", "No rooms found", "Keine Räume gefunden")}</div>
      ) : (
        pages.map((page, pi) => (
          <div
            key={pi}
            className="gl-sheet mx-auto mt-6 shadow-xl print:mt-0"
            style={{ width: "210mm", height: "297mm", background: "#fff", color: INK, display: "grid", gridTemplateColumns: format === "a6" ? "1fr 1fr" : "1fr", gridTemplateRows: "1fr 1fr" }}
          >
            {page.map((r) => (format === "a6"
              ? <LabelA6 key={r.id} r={r} brand={brand} mark={mark} text={text} />
              : <LabelA5 key={r.id} r={r} brand={brand} mark={mark} text={text} />))}
          </div>
        ))
      )}
    </div>
  );
}

type Text = { room: string; scan: string; headline: string; sub: string; seats: (n: number) => string; resp: string; capacity: string; branch: string };

const markOf = (name: string) => splitName(name).num ?? (name.trim()[0] ?? "").toUpperCase();

function LabelA6({ r, brand, mark, text }: { r: LabelRoom; brand: BrandView; mark: string; text: Text }) {
  return (
    <div className="gl-cut" style={{ display: "flex", flexDirection: "column", overflow: "hidden", border: "0.25mm dashed #cbd5e1", background: "#fff" }}>
      <div style={{ position: "relative", overflow: "hidden", height: "68mm", flexShrink: 0, background: HERO, color: "#fff", padding: "7mm 7mm 23.5mm", display: "flex", flexDirection: "column" }}>
        <HeroBg mark={markOf(r.name)} size={104} right="-10mm" bottom="-34mm" />
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "3mm" }}>
          <BrandLogo brand={brand} variant="dark" className="h-[8mm] w-auto max-w-[46mm] object-contain" textClassName="text-[4.5mm] font-extrabold text-white" />
          {r.branch && <GlassPill size={2.5}><Svg d={ICON.pin} size="3.2mm" color="#fdba74" width={2.2} /><span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{r.branch}</span></GlassPill>}
        </div>
        <div style={{ position: "relative", marginTop: "auto" }}>
          <Title r={r} text={text} numBase={36} wordBase={5.4} />
        </div>
      </div>
      <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", alignItems: "center", marginTop: "-12mm", padding: "0 6mm" }}>
        <div className="gl-q50"><QrCard r={r} mark={mark} mm={50} label={text.scan} labelSize={2.3} /></div>
        <div style={{ marginTop: "3.6mm", display: "flex", alignItems: "center", gap: "1.4mm", fontSize: "3.7mm", fontWeight: 800, letterSpacing: "-0.015em", color: INK, textAlign: "center" }}>
          <Svg d={ICON.phone} size="4mm" color={ORANGE} width={2.2} />
          {text.headline}
        </div>
        <div style={{ marginTop: "0.9mm", fontSize: "2.55mm", fontWeight: 500, color: MUTED, textAlign: "center" }}>{text.sub}</div>
        {(r.capacity > 0 || r.responsible) && (
          <div style={{ marginTop: "auto", marginBottom: "4.6mm", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "1.6mm", maxWidth: "100%" }}>
            {r.capacity > 0 && <Chip icon={ICON.seats} size={2.6}>{text.seats(r.capacity)}</Chip>}
            {r.responsible && <Chip icon={ICON.user} size={2.6}>{r.responsible}</Chip>}
          </div>
        )}
      </div>
      <FlagStripe />
    </div>
  );
}

function LabelA5({ r, brand, mark, text }: { r: LabelRoom; brand: BrandView; mark: string; text: Text }) {
  const meta = (icon: ReactNode, caption: string, value: string) => (
    <div style={{ display: "flex", alignItems: "center", gap: "2.6mm", minWidth: 0 }}>
      <span style={{ display: "grid", placeItems: "center", width: "8.4mm", height: "8.4mm", flexShrink: 0, borderRadius: "2.6mm", background: "rgba(255,255,255,0.08)", border: "0.25mm solid rgba(255,255,255,0.16)" }}><Svg d={icon} size="4.2mm" color="#fdba74" width={2.1} /></span>
      <span style={{ display: "flex", flexDirection: "column", gap: "0.5mm", minWidth: 0 }}>
        <span style={{ fontSize: "2.3mm", fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", color: "rgba(255,255,255,0.5)" }}>{caption}</span>
        <span style={{ fontSize: "3.7mm", fontWeight: 700, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{value}</span>
      </span>
    </div>
  );
  return (
    <div className="gl-cut" style={{ position: "relative", display: "flex", overflow: "hidden", border: "0.25mm dashed #cbd5e1", background: "#fff" }}>
      <div style={{ position: "relative", overflow: "hidden", width: "102mm", flexShrink: 0, background: HERO, color: "#fff", padding: "11mm 10mm 12mm 11mm", display: "flex", flexDirection: "column" }}>
        <HeroBg mark={markOf(r.name)} size={150} right="-16mm" bottom="-48mm" />
        <div style={{ position: "relative" }}>
          <BrandLogo brand={brand} variant="dark" className="h-[10.5mm] w-auto max-w-[60mm] object-contain" textClassName="text-[6mm] font-extrabold text-white" />
        </div>
        <div style={{ position: "relative", marginTop: "auto", paddingTop: "8mm" }}>
          <Title r={r} text={text} numBase={60} wordBase={7.4} stack scales={[1, 0.85, 0.64]} />
        </div>
        <div style={{ position: "relative", marginTop: "auto", paddingTop: "8mm", display: "flex", flexDirection: "column", gap: "3mm" }}>
          {r.capacity > 0 && meta(ICON.seats, text.capacity, text.seats(r.capacity))}
          {r.branch && meta(ICON.pin, text.branch, r.branch)}
          {r.responsible && meta(ICON.user, text.resp, r.responsible)}
        </div>
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "8mm 7mm 9mm", background: "radial-gradient(85% 60% at 50% 0%, #fff3e8 0%, #ffffff 72%)" }}>
        <div className="gl-q64"><QrCard r={r} mark={mark} mm={64} label={text.scan} labelSize={2.9} /></div>
        <div style={{ marginTop: "5mm", display: "flex", alignItems: "center", gap: "1.8mm", fontSize: "4.5mm", fontWeight: 800, letterSpacing: "-0.015em", color: INK, textAlign: "center" }}>
          <Svg d={ICON.phone} size="4.8mm" color={ORANGE} width={2.2} />
          {text.headline}
        </div>
        <div style={{ marginTop: "1.2mm", fontSize: "3.1mm", fontWeight: 500, color: MUTED, textAlign: "center" }}>{text.sub}</div>
      </div>
      <FlagStripe style={{ position: "absolute", left: 0, right: 0, bottom: 0 }} />
    </div>
  );
}
