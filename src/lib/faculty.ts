import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api";

/** Resolve the faculty profile for an authenticated faculty user. */
export async function getFacultyProfile(userId: string) {
  const faculty = await prisma.faculty.findUnique({
    where: { userId },
    include: { department: true },
  });
  if (!faculty) {
    throw new AppError("FORBIDDEN", "No faculty profile for this account", 403);
  }
  return faculty;
}

/** Fetch a session and assert the given user owns it. */
export async function getOwnedSession(userId: string, sessionId: string) {
  const faculty = await getFacultyProfile(userId);
  const session = await prisma.attendanceSession.findUnique({
    where: { id: sessionId },
    include: { course: true, section: true },
  });
  if (!session) throw new AppError("NOT_FOUND", "Session not found", 404);
  if (session.facultyId !== faculty.id) {
    throw new AppError("FORBIDDEN", "This session belongs to another faculty", 403);
  }
  return { faculty, session };
}

/** Live roster snapshot for a session (used by SSE + initial render). */
export async function getSessionRoster(sessionId: string) {
  const [records, totalStudents, suspicious] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: { sessionId },
      include: { student: { include: { user: true } } },
      orderBy: { markedAt: "desc" },
    }),
    prisma.attendanceSession
      .findUnique({
        where: { id: sessionId },
        select: { section: { select: { _count: { select: { students: true } } } } },
      })
      .then((s) => s?.section._count.students ?? 0),
    prisma.auditLog.findMany({
      where: {
        entityId: sessionId,
        action: { in: ["REPLAY_BLOCKED", "CHALLENGE_FAILED", "RATE_LIMITED", "SCAN_REJECTED_EXPIRED", "SCAN_REJECTED_INVALID"] },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const present = records.filter((r) => r.status === "PRESENT").length;
  const late = records.filter((r) => r.status === "LATE").length;

  return {
    counts: { present, late, marked: records.length, total: totalStudents },
    students: records.map((r) => ({
      id: r.id,
      name: r.student.user.name,
      rollNumber: r.student.rollNumber,
      status: r.status,
      markedAt: r.markedAt.toISOString(),
    })),
    suspicious: suspicious.map((s) => ({
      id: s.id,
      action: s.action,
      ipAddress: s.ipAddress,
      createdAt: s.createdAt.toISOString(),
    })),
  };
}

export type SessionRoster = Awaited<ReturnType<typeof getSessionRoster>>;
