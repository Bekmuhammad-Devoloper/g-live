"use client";

import type { Locale } from "@/lib/constants";
import { tr } from "@/lib/tr";
import { cn } from "@/lib/cn";
import { Icon } from "./Icon";

export const SIP_ENABLED_KEY = "gl-softphone-enabled";

export function readSipEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try { return localStorage.getItem(SIP_ENABLED_KEY) !== "0"; } catch { return true; }
}

export function storeSipEnabled(on: boolean): void {
  try { localStorage.setItem(SIP_ENABLED_KEY, on ? "1" : "0"); } catch {}
}

interface SipSwitchProps { locale: Locale; enabled: boolean; onToggle: () => void }

export function SipSwitch({ locale, enabled, onToggle }: SipSwitchProps) {
  const label = enabled
    ? tr(locale, { uz: "SIP yoniq", ru: "SIP вкл.", en: "SIP on", de: "SIP an" })
    : tr(locale, { uz: "SIP o'chiq", ru: "SIP выкл.", en: "SIP off", de: "SIP aus" });
  const hint = enabled
    ? tr(locale, { uz: "SIP'ni o'chirish — qo'ng'iroqlar sizga kelmaydi", ru: "Выключить SIP — звонки не будут поступать", en: "Turn SIP off — calls will not reach you", de: "SIP ausschalten — Anrufe erreichen Sie nicht" })
    : tr(locale, { uz: "SIP'ni yoqish", ru: "Включить SIP", en: "Turn SIP on", de: "SIP einschalten" });
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={onToggle}
      title={hint}
      className="flex items-center gap-1.5 rounded-full bg-white/15 py-0.5 pl-2.5 pr-0.5 text-[11px] font-semibold text-white transition hover:bg-white/25"
    >
      {label}
      <span className={cn("relative h-4 w-7 rounded-full transition-colors", enabled ? "bg-white" : "bg-white/30")}>
        <span className={cn("absolute top-0.5 h-3 w-3 rounded-full transition-all", enabled ? "left-3.5 bg-emerald-600" : "left-0.5 bg-white")} />
      </span>
    </button>
  );
}

export function SipOffInfo({ locale, onEnable }: { locale: Locale; onEnable: () => void }) {
  return (
    <div className="py-6 text-center">
      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-white/5 text-slate-400"><Icon name="phoneOff" className="h-6 w-6" /></div>
      <p className="text-sm font-medium text-slate-200">{tr(locale, { uz: "SIP o'chirilgan", ru: "SIP выключен", en: "SIP is off", de: "SIP ist aus" })}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">
        {tr(locale, {
          uz: "Qo'ng'iroqlar sizga kelmaydi va qo'ng'iroq qilib bo'lmaydi. Ishga qaytganingizda yoqing.",
          ru: "Звонки к вам не поступают, звонить нельзя. Включите, когда вернётесь к работе.",
          en: "Calls will not reach you and you cannot call out. Turn it on when you are back.",
          de: "Anrufe erreichen Sie nicht und Sie können nicht anrufen. Schalten Sie es ein, wenn Sie zurück sind.",
        })}
      </p>
      <button onClick={onEnable} className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600">
        <Icon name="phoneCall" className="h-3.5 w-3.5" />
        {tr(locale, { uz: "SIP'ni yoqish", ru: "Включить SIP", en: "Turn SIP on", de: "SIP einschalten" })}
      </button>
    </div>
  );
}
