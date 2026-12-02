import "server-only";
import { prisma } from "./db";

type Target = { groupId: string } | { programId: string };

export async function recordFeeChange(target: Target, oldFee: number | null, newFee: number | null, authorId?: string | null): Promise<void> {
  if (oldFee === newFee) return;
  const now = new Date();
  const fromMonth = now.getFullYear() * 12 + now.getMonth();
  const where = "groupId" in target ? { groupId: target.groupId } : { programId: target.programId };
  const count = await prisma.feeHistory.count({ where });
  if (count === 0) await prisma.feeHistory.create({ data: { ...where, monthlyFee: oldFee, fromMonth: 0, authorId: authorId ?? null } });
  const cur = await prisma.feeHistory.findFirst({ where: { ...where, fromMonth }, select: { id: true } });
  if (cur) await prisma.feeHistory.update({ where: { id: cur.id }, data: { monthlyFee: newFee, authorId: authorId ?? null } });
  else await prisma.feeHistory.create({ data: { ...where, monthlyFee: newFee, fromMonth, authorId: authorId ?? null } });
}
