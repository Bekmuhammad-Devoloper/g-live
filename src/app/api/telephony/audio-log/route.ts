import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";

const num = (v: unknown, max: number): number => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : 0;
};
const optNum = (v: unknown, max: number): number | null => {
  const n = Number(v);
  return v != null && Number.isFinite(n) && n >= 0 ? Math.min(n, max) : null;
};
const str = (v: unknown, max: number): string | null => {
  const s = typeof v === "string" ? v.trim().slice(0, max) : "";
  return s || null;
};

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== "object") return NextResponse.json({ error: "invalid" }, { status: 400 });

  const duration = Math.round(num(b.duration, 6 * 3600));
  if (duration < 3) return NextResponse.json({ ok: true, skipped: true });

  await prisma.callAudioLog.create({
    data: {
      userId: s.userId,
      ext: str(b.ext, 32),
      peer: str(b.peer, 32),
      direction: b.direction === "in" ? "in" : "out",
      micLabel: str(b.micLabel, 160),
      bluetooth: b.bluetooth === true,
      duration,
      packetsSent: Math.round(num(b.packetsSent, 10_000_000)),
      packetsLost: Math.round(num(b.packetsLost, 10_000_000)),
      jitterMs: optNum(b.jitterMs, 60_000),
      rttMs: optNum(b.rttMs, 60_000),
      micLevel: optNum(b.micLevel, 1),
    },
  });
  return NextResponse.json({ ok: true });
}
