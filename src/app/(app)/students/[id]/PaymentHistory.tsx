"use client";

import { useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import { tr } from "@/lib/tr";
import { PAYMENT_METHOD_LABELS, label, type Locale } from "@/lib/constants";
import { Icon } from "../../_components/Icon";
import EditPaymentButton from "../EditPaymentButton";
import { ReceiptModal } from "../PaymentPanel";
import { getPaymentReceipt, type ReceiptData } from "../actions";
import type { PaymentMonth, PaymentMonths } from "@/lib/debt";

export interface HistoryPay {
  id: string;
  amount: number;
  method: string;
  status: string;
  purpose: string | null;
  note: string | null;
  promoCode: string | null;
  discount: number;
  createdAt: string;
  author: string | null;
}

type Txt = { uz: string; ru: string; en: string; de: string };

const p2 = (n: number) => String(n).padStart(2, "0");
const day = (iso: string) => {
  const d = new Date(iso);
  return `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()}`;
};
const stamp = (iso: string) => {
  const d = new Date(iso);
  return `${day(iso)} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
};
const num = (n: number) => Math.abs(n).toLocaleString("ru-RU").replace(/ /g, " ");

function kindOf(p: HistoryPay): { label: Txt; badge: string; sign: string; amount: string } {
  switch (p.status) {
    case "PAID":
      return { label: { uz: "to'lov", ru: "оплата", en: "payment", de: "Zahlung" }, badge: "bg-emerald-500 text-white", sign: "+", amount: "text-emerald-600 dark:text-emerald-400" };
    case "PENDING":
      return { label: { uz: "qarz", ru: "долг", en: "charge", de: "Forderung" }, badge: "bg-slate-400 text-white dark:bg-white/20", sign: "−", amount: "text-slate-700 dark:text-slate-200" };
    case "ADJUST":
      return { label: { uz: "tuzatish", ru: "корректировка", en: "adjustment", de: "Korrektur" }, badge: "bg-sky-500 text-white", sign: p.amount > 0 ? "−" : "+", amount: "text-slate-700 dark:text-slate-200" };
    case "REFUNDED":
      return { label: { uz: "qaytarildi", ru: "возврат", en: "refund", de: "Erstattung" }, badge: "bg-orange-500 text-white", sign: "−", amount: "text-orange-600 dark:text-orange-400" };
    default:
      return { label: { uz: "bekor", ru: "отменён", en: "cancelled", de: "storniert" }, badge: "bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300", sign: "", amount: "text-slate-400" };
  }
}

function Note({ text, locale }: { text: string; locale: Locale }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 90 || text.split("\n").length > 2;
  return (
    <div className="mt-1">
      <p className={cn("whitespace-pre-wrap break-words text-[13px] leading-relaxed text-slate-500 dark:text-slate-400", long && !open && "line-clamp-2")}>{text}</p>
      {long && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mt-1.5 inline-flex h-7 items-center rounded-full border border-slate-200 bg-white px-3 text-[12px] font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:text-white"
        >
          {open ? tr(locale, { uz: "Kamroq", ru: "Свернуть", en: "Less", de: "Weniger" }) : tr(locale, { uz: "Ko'proq", ru: "Подробнее", en: "More", de: "Mehr" })}
        </button>
      )}
    </div>
  );
}

const MONTHS: Record<string, string[]> = {
  uz: ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"],
  ru: ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  de: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
};
const monthTitle = (key: string, locale: Locale) => {
  const [y, m] = key.split("-").map(Number);
  return `${(MONTHS[locale] ?? MONTHS.uz)[m - 1]} ${y}`;
};
const monthKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
};

type Line = { p: HistoryPay; part?: number };
type Section = { key: string; title: string; month?: PaymentMonth; lines: Line[] };

export default function PaymentHistory({ payments, months, locale, canEdit }: { payments: HistoryPay[]; months?: PaymentMonths; locale: Locale; canEdit: boolean }) {
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [, start] = useTransition();
  const L = (uz: string, ru: string, en: string, de: string) => tr(locale, { uz, ru, en, de });

  const print = (id: string) => {
    setBusy(id);
    setFailed(null);
    start(async () => {
      const r = await getPaymentReceipt(id).catch(() => null);
      setBusy(null);
      if (r) setReceipt(r);
      else setFailed(id);
    });
  };

  const th = "px-3 py-3 text-left text-[13px] font-semibold text-slate-800 dark:text-slate-200";

  const sections: Section[] = [];
  if (months && months.months.length > 0) {
    const byId = new Map(payments.map((p) => [p.id, p]));
    const placed = new Set<string>();
    const map = new Map<string, Section>();
    for (const m of months.months) map.set(m.month, { key: m.month, title: monthTitle(m.month, locale), month: m, lines: [] });
    const first = months.months[0].month;
    const last = months.months[months.months.length - 1].month;
    const sectionFor = (iso: string) => {
      let k = monthKey(iso);
      if (k < first) k = first;
      if (k > last) k = last;
      return map.get(k)!;
    };
    for (const m of months.months) {
      for (const it of m.items) {
        const p = byId.get(it.paymentId);
        if (!p) continue;
        placed.add(p.id);
        map.get(m.month)!.lines.push({ p, part: it.amount });
      }
    }
    const surplus: Section = { key: "surplus", title: L("Balans — keyingi oylar uchun", "Баланс — на следующие месяцы", "Balance — for upcoming months", "Guthaben — für kommende Monate"), lines: [] };
    for (const it of months.surplus) {
      const p = byId.get(it.paymentId);
      if (!p) continue;
      placed.add(p.id);
      surplus.lines.push({ p, part: it.amount });
    }
    for (const p of payments) if (!placed.has(p.id)) sectionFor(p.createdAt).lines.push({ p });
    for (const s of map.values()) s.lines.sort((a, b) => b.p.createdAt.localeCompare(a.p.createdAt));
    if (surplus.lines.length) sections.push(surplus);
    for (const m of [...months.months].reverse()) {
      const s = map.get(m.month)!;
      if (s.lines.length || m.fee > 0 || m.extra > 0) sections.push(s);
    }
  } else {
    sections.push({ key: "all", title: "", lines: payments.map((p) => ({ p })) });
  }

  const header = (s: Section) => {
    if (s.key === "all") return null;
    const m = s.month;
    const allocated = s.lines.reduce((a, l) => a + (l.part ?? 0), 0);
    const owed = m ? Math.max(0, m.fee + m.extra - m.forgiven) : 0;
    const status = !m ? null : owed <= 0 ? (m.forgiven > 0 ? "adjusted" : "none") : allocated >= owed ? "full" : allocated > 0 ? "part" : "unpaid";
    const chip = "inline-flex items-center rounded-md px-2 py-0.5 text-[12px] font-medium tabular-nums";
    return (
      <tr>
        <td colSpan={6} className="border-t-2 border-slate-200 bg-slate-100/80 px-4 py-2.5 dark:border-white/10 dark:bg-white/[0.05]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[14px] font-bold text-slate-800 dark:text-slate-100">{s.title}</span>
            {m && m.fee > 0 && <span className={cn(chip, "bg-white text-slate-600 dark:bg-white/10 dark:text-slate-300")}>{L("Oylik", "Месяц", "Monthly", "Monat")}: {num(m.fee)}</span>}
            {m && m.extra > 0 && <span className={cn(chip, "bg-white text-slate-600 dark:bg-white/10 dark:text-slate-300")}>{L("Qo'shimcha qarz", "Доп. долг", "Extra charge", "Zusatzforderung")}: {num(m.extra)}</span>}
            {m && m.forgiven > 0 && <span className={cn(chip, "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300")}>{L("Tuzatildi", "Скорректировано", "Adjusted", "Korrigiert")}: −{num(m.forgiven)}</span>}
            {(m || s.key === "surplus") && <span className={cn(chip, "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300")}>{L("To'langan", "Оплачено", "Paid", "Bezahlt")}: {num(allocated)}</span>}
            {status === "full" && <span className={cn(chip, "bg-emerald-500 font-semibold text-white")}>{L("To'liq to'langan", "Оплачено полностью", "Fully paid", "Vollständig bezahlt")}</span>}
            {status === "part" && <span className={cn(chip, "bg-amber-500 font-semibold text-white")}>{L("Qisman", "Частично", "Partial", "Teilweise")} · {L("qoldi", "осталось", "left", "offen")} {num(owed - allocated)}</span>}
            {status === "adjusted" && <span className={cn(chip, "bg-sky-500 font-semibold text-white")}>{L("Tuzatish bilan yopilgan", "Закрыт корректировкой", "Closed by adjustment", "Durch Korrektur ausgeglichen")}</span>}
            {status === "unpaid" && <span className={cn(chip, "bg-rose-500 font-semibold text-white")}>{L("To'lanmagan", "Не оплачено", "Unpaid", "Unbezahlt")}</span>}
          </div>
        </td>
      </tr>
    );
  };

  let zebra = 0;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[780px] border-separate border-spacing-0">
        <thead>
          <tr>
            <th className={cn(th, "pl-4")}>{L("Sana", "Дата", "Date", "Datum")}</th>
            <th className={th}>{L("Turi", "Тип", "Type", "Typ")}</th>
            <th className={th}>{L("Miqdor", "Сумма", "Amount", "Betrag")}</th>
            <th className={th}>{L("Izoh", "Комментарий", "Note", "Notiz")}</th>
            <th className={th}>{L("Xodim", "Сотрудник", "Staff", "Mitarbeiter")}</th>
            <th className={cn(th, "pr-4")} />
          </tr>
        </thead>
        {sections.map((s) => (
        <tbody key={s.key}>
          {header(s)}
          {s.lines.length === 0 && (
            <tr><td colSpan={6} className="border-t border-slate-100 px-4 py-3 text-[13px] text-slate-400 dark:border-white/[0.06]">{L("Bu oy uchun to'lov yo'q", "Оплат за этот месяц нет", "No payments for this month", "Keine Zahlungen für diesen Monat")}</td></tr>
          )}
          {s.lines.map(({ p, part }) => {
            const k = kindOf(p);
            const split = part != null && part < p.amount + p.discount;
            const shown = part != null ? Math.round((part * p.amount) / Math.max(1, p.amount + p.discount)) : p.amount;
            const td = cn("border-t border-slate-100 px-3 py-3.5 align-top dark:border-white/[0.06]", zebra++ % 2 === 0 && "bg-slate-50/80 dark:bg-white/[0.025]");
            return (
              <tr key={`${s.key}-${p.id}`}>
                <td className={cn(td, "whitespace-nowrap pl-4 text-[13.5px] font-medium tabular-nums text-slate-700 dark:text-slate-200")}>{day(p.createdAt)}</td>
                <td className={td}>
                  <span className={cn("inline-flex rounded-md px-2 py-0.5 text-[11.5px] font-semibold", k.badge)}>{tr(locale, k.label)}</span>
                </td>
                <td className={cn(td, "whitespace-nowrap text-[15px] font-semibold tabular-nums", k.amount)}>
                  <span className={cn(p.status === "CANCELLED" && "line-through")}>{k.sign}{num(shown)}</span> <span className="text-[11px] font-medium text-slate-400">so&apos;m</span>
                  {split && (
                    <div className="mt-0.5 text-[11.5px] font-medium text-slate-400">
                      {L(`${num(p.amount)} so'mlik to'lovdan`, `из платежа ${num(p.amount)} сум`, `of a ${num(p.amount)} payment`, `von ${num(p.amount)} Zahlung`)}
                    </div>
                  )}
                </td>
                <td className={cn(td, "max-w-[280px]")}>
                  {p.purpose && (
                    <span className="inline-block max-w-full truncate rounded-md bg-slate-100 px-2 py-0.5 text-[11.5px] font-semibold text-slate-700 dark:bg-white/[0.07] dark:text-slate-200">{p.purpose}</span>
                  )}
                  {p.status === "PAID" && <div className="mt-1 text-[13px] text-slate-600 dark:text-slate-300">{label(PAYMENT_METHOD_LABELS, p.method, locale)}</div>}
                  {p.promoCode && (
                    <div className="mt-1 text-[12px] font-medium text-violet-600 dark:text-violet-300">
                      {L("Promokod", "Промокод", "Promo", "Promo")} {p.promoCode}{p.discount ? ` · −${num(p.discount)}` : ""}
                    </div>
                  )}
                  {p.note && <Note text={p.note} locale={locale} />}
                  {!p.purpose && !p.note && p.status !== "PAID" && <span className="text-[13px] text-slate-300 dark:text-slate-600">—</span>}
                </td>
                <td className={td}>
                  <div className="text-[13px] font-medium text-slate-700 dark:text-slate-200">{p.author ?? L("Tizim", "Система", "System", "System")}</div>
                  <div className="mt-0.5 text-[12px] tabular-nums text-slate-400">{stamp(p.createdAt)}</div>
                </td>
                <td className={cn(td, "pr-4 text-right")}>
                  <div className="flex items-center justify-end gap-1">
                    {p.status === "PAID" && (
                      <button
                        type="button"
                        onClick={() => print(p.id)}
                        disabled={busy === p.id}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-brand-300 px-3 text-[12.5px] font-medium text-brand-700 transition hover:bg-brand-50 disabled:opacity-60 dark:border-brand-400/40 dark:text-brand-200 dark:hover:bg-brand-500/10"
                      >
                        <Icon name={busy === p.id ? "refresh" : "printer"} className={cn("h-3.5 w-3.5", busy === p.id && "animate-spin")} />
                        {L("Chop etish", "Печать", "Print", "Drucken")}
                      </button>
                    )}
                    {canEdit && <EditPaymentButton paymentId={p.id} locale={locale} />}
                  </div>
                  {failed === p.id && <div className="mt-1 text-[11px] text-rose-500">{L("Chek ochilmadi", "Чек не открылся", "Receipt unavailable", "Beleg nicht verfügbar")}</div>}
                </td>
              </tr>
            );
          })}
        </tbody>
        ))}
      </table>
      {receipt && <ReceiptModal receipt={receipt} locale={locale} onClose={() => setReceipt(null)} />}
    </div>
  );
}
