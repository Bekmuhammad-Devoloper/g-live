import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { LOCALES, type Locale } from "@/lib/constants";
import { getBrand } from "@/lib/brand";
import { getRoomSchedule } from "@/lib/roomSchedule";
import BrandLogo from "@/app/BrandLogo";
import AutoRefresh from "./AutoRefresh";
import RoomView, { type RoomNow } from "./RoomView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [brand, room] = await Promise.all([getBrand(), getRoomSchedule(id)]);
  return { title: room ? `${room.name} — ${brand.name}` : brand.name, robots: { index: false, follow: false } };
}

function localeOf(accept: string): Locale {
  for (const part of accept.split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase() as Locale;
    if (LOCALES.includes(code)) return code;
  }
  return "uz";
}

function tashkentNow(): RoomNow {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tashkent", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const dow = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday"));
  return { dow: dow > 0 ? dow : 1, min: Number(get("hour")) * 60 + Number(get("minute")), clock: `${get("hour")}:${get("minute")}` };
}

export default async function RoomPublicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [room, brand, h] = await Promise.all([getRoomSchedule(id), getBrand(), headers()]);
  if (!room) notFound();
  return (
    <>
      <AutoRefresh />
      <RoomView
        room={room}
        locale={localeOf(h.get("accept-language") ?? "")}
        now={tashkentNow()}
        brandName={brand.name}
        logo={<BrandLogo brand={brand} variant="light" className="h-8 w-auto max-w-[170px] object-contain" textClassName="text-lg font-extrabold text-slate-900 dark:text-slate-100" />}
      />
    </>
  );
}
