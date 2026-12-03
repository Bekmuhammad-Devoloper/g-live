"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/lib/constants";
import { tr } from "@/lib/tr";
import { cn } from "@/lib/cn";
import { Icon } from "./Icon";

// Yuqori qatordagi kalit (Topbar) va softfon (Softphone) bir-biridan alohida komponentlar:
// yoqilgan/o'chirilgan holat localStorage + brauzer hodisasi orqali, ulanish holati esa
// softfon e'lon qiladigan hodisa orqali almashinadi.

export const SIP_ENABLED_KEY = "gl-softphone-enabled";
const ENABLED_EVENT = "glive:sip-enabled";
const STATE_EVENT = "glive:sip-state";

export type SipStatus = "init" | "connecting" | "registered" | "failed" | "disabled" | "off";
export interface SipState { status: SipStatus; busy: boolean }

let lastState: SipState | null = null;

function readSipEnabled(): boolean {
  try { return localStorage.getItem(SIP_ENABLED_KEY) !== "0"; } catch { return true; }
}

export function setSipEnabled(on: boolean): void {
  try { localStorage.setItem(SIP_ENABLED_KEY, on ? "1" : "0"); } catch {}
  window.dispatchEvent(new CustomEvent<boolean>(ENABLED_EVENT, { detail: on }));
}

/** null — hali o'qilmagan (server render / birinchi chizish). */
export function useSipEnabled(): boolean | null {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    setEnabled(readSipEnabled());
    const onLocal = (e: Event) => setEnabled((e as CustomEvent<boolean>).detail);
    const onStorage = (e: StorageEvent) => { if (e.key === SIP_ENABLED_KEY) setEnabled(e.newValue !== "0"); };
    window.addEventListener(ENABLED_EVENT, onLocal);
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener(ENABLED_EVENT, onLocal); window.removeEventListener("storage", onStorage); };
  }, []);
  return enabled;
}

export function publishSipState(state: SipState): void {
  lastState = state;
  window.dispatchEvent(new CustomEvent<SipState>(STATE_EVENT, { detail: state }));
}

function useSipState(): SipState | null {
  const [state, setState] = useState<SipState | null>(null);
  useEffect(() => {
    setState(lastState);
    const on = (e: Event) => setState((e as CustomEvent<SipState>).detail);
    window.addEventListener(STATE_EVENT, on);
    return () => window.removeEventListener(STATE_EVENT, on);
  }, []);
  return state;
}

const DOT: Record<SipStatus, string> = {
  registered: "bg-emerald-500",
  failed: "bg-rose-500",
  off: "bg-slate-400",
  disabled: "bg-slate-400",
  init: "bg-amber-400",
  connecting: "bg-amber-400",
};

function statusHint(locale: Locale, s: SipStatus): string {
  switch (s) {
    case "registered": return tr(locale, { uz: "Telefoniyaga ulangan", ru: "Подключено к телефонии", en: "Connected to telephony", de: "Mit Telefonie verbunden" });
    case "failed": return tr(locale, { uz: "Telefoniyaga ulanmadi", ru: "Нет подключения к телефонии", en: "Telephony connection failed", de: "Telefonie-Verbindung fehlgeschlagen" });
    case "off": return tr(locale, { uz: "SIP o'chirilgan — qo'ng'iroqlar sizga kelmaydi", ru: "SIP выключен — звонки не поступают", en: "SIP is off — calls will not reach you", de: "SIP aus — Anrufe erreichen Sie nicht" });
    default: return tr(locale, { uz: "Telefoniyaga ulanmoqda...", ru: "Подключение к телефонии...", en: "Connecting to telephony...", de: "Verbindung zur Telefonie..." });
  }
}

/** Yuqori qatordagi (valyuta kurslari yonidagi) SIP yoqish/o'chirish kaliti. */
export function SipTopSwitch({ locale }: { locale: Locale }) {
  const enabled = useSipEnabled();
  const state = useSipState();
  if (enabled === null || state?.status === "disabled") return null;
  const status: SipStatus = enabled ? state?.status ?? "init" : "off";
  const busy = state?.busy ?? false;
  const hint = busy
    ? tr(locale, { uz: "Qo'ng'iroq davomida SIP'ni o'chirib bo'lmaydi", ru: "Во время звонка SIP выключить нельзя", en: "SIP cannot be turned off during a call", de: "SIP kann während eines Anrufs nicht ausgeschaltet werden" })
    : statusHint(locale, status);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      disabled={busy}
      onClick={() => setSipEnabled(!enabled)}
      title={hint}
      className={cn(
        "flex h-9 shrink-0 items-center gap-2 rounded-lg border px-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
        enabled
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
          : "border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
      )}
    >
      <span className={cn("h-2 w-2 rounded-full", DOT[status], status === "connecting" || status === "init" ? "animate-pulse" : "")} />
      <span>SIP</span>
      <span className="hidden md:inline">{enabled ? tr(locale, { uz: "yoniq", ru: "вкл.", en: "on", de: "an" }) : tr(locale, { uz: "o'chiq", ru: "выкл.", en: "off", de: "aus" })}</span>
      <span className={cn("relative h-4 w-7 rounded-full transition-colors", enabled ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600")}>
        <span className={cn("absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all", enabled ? "left-3.5" : "left-0.5")} />
      </span>
    </button>
  );
}

export function SipOffInfo({ locale }: { locale: Locale }) {
  return (
    <div className="py-6 text-center">
      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-white/5 text-slate-400"><Icon name="phoneOff" className="h-6 w-6" /></div>
      <p className="text-sm font-medium text-slate-200">{tr(locale, { uz: "SIP o'chirilgan", ru: "SIP выключен", en: "SIP is off", de: "SIP ist aus" })}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">
        {tr(locale, {
          uz: "Qo'ng'iroqlar sizga kelmaydi va qo'ng'iroq qilib bo'lmaydi. Yuqoridagi «SIP» kalitidan yoki shu tugmadan yoqing.",
          ru: "Звонки к вам не поступают, звонить нельзя. Включите переключателем «SIP» вверху или этой кнопкой.",
          en: "Calls will not reach you and you cannot call out. Turn it on with the «SIP» switch at the top or this button.",
          de: "Anrufe erreichen Sie nicht und Sie können nicht anrufen. Mit dem «SIP»-Schalter oben oder dieser Taste einschalten.",
        })}
      </p>
      <button onClick={() => setSipEnabled(true)} className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600">
        <Icon name="phoneCall" className="h-3.5 w-3.5" />
        {tr(locale, { uz: "SIP'ni yoqish", ru: "Включить SIP", en: "Turn SIP on", de: "SIP einschalten" })}
      </button>
    </div>
  );
}
