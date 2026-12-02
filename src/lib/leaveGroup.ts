import "server-only";
import { prisma } from "./db";
import type { Pause } from "./debt";
import { writeAudit } from "./audit";

function addPause(raw: string | null, from: Date, to: Date): string {
  let arr: Pause[] = [];
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) arr = parsed;
  } catch {}
  arr.push({ from: from.toISOString(), to: to.toISOString() });
  return JSON.stringify(arr);
}

export async function rejoinGroup(params: {
  studentId: string;
  groupId: string;
  actorId: string;
  reason: string;
  now?: Date;
}): Promise<void> {
  const { studentId, groupId, actorId, reason } = params;
  const now = params.now ?? new Date();
  const row = await prisma.groupStudent.findUnique({
    where: { groupId_studentId: { groupId, studentId } },
    select: { id: true, isActive: true, joinedAt: true, leftAt: true, pauses: true, group: { select: { name: true } } },
  });
  if (!row) {
    await prisma.groupStudent.create({ data: { groupId, studentId, isActive: true, joinedAt: now } });
    return;
  }
  if (row.isActive) return;

  const from = row.leftAt ?? row.joinedAt;
  await prisma.groupStudent.update({
    where: { id: row.id },
    data: { isActive: true, leftAt: null, pauses: addPause(row.pauses, from, now) },
  });
  await writeAudit({
    actorId,
    action: "UPDATE",
    entityType: "GroupStudent",
    entityId: studentId,
    oldValue: { group: row.group.name, leftAt: row.leftAt },
    newValue: { rejoined: true, pauseFrom: from, pauseTo: now },
    reason,
  });
}

export async function leaveGroups(params: {
  studentId: string;
  groupIds?: string[];
  actorId: string;
  reason: string;
}): Promise<{ closed: number }> {
  const { studentId, actorId, reason } = params;
  const active = await prisma.groupStudent.findMany({
    where: { studentId, isActive: true, ...(params.groupIds ? { groupId: { in: params.groupIds } } : {}) },
    select: { id: true, groupId: true, group: { select: { name: true } } },
  });
  if (active.length === 0) return { closed: 0 };

  await prisma.groupStudent.updateMany({
    where: { id: { in: active.map((a) => a.id) } },
    data: { isActive: false, leftAt: new Date() },
  });

  await writeAudit({
    actorId,
    action: "UPDATE",
    entityType: "GroupStudent",
    entityId: studentId,
    oldValue: { groups: active.map((a) => a.group.name) },
    newValue: { left: true },
    reason,
  });
  return { closed: active.length };
}
