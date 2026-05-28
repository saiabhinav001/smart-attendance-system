import { format } from "date-fns";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api";

/** Resolve the student profile (with section + department) for a user. */
export async function getStudentContext(userId: string) {
  const student = await prisma.student.findUnique({
    where: { userId },
    include: { user: true, section: { include: { department: true } } },
  });
  if (!student) {
    throw new AppError("FORBIDDEN", "No student profile for this account", 403);
  }
  return student;
}

/**
 * Lightweight identity for the scan/verify hot path — selects only the fields
 * those routes need (no joins), reducing per-request query overhead.
 */
export async function getStudentIdentity(userId: string) {
  const student = await prisma.student.findUnique({
    where: { userId },
    select: { id: true, sectionId: true, rollNumber: true },
  });
  if (!student) {
    throw new AppError("FORBIDDEN", "No student profile for this account", 403);
  }
  return student;
}

export type StudentStats = {
  overall: {
    total: number;
    attended: number;
    present: number;
    late: number;
    absent: number;
    percentage: number;
  };
  byCourse: Array<{
    code: string;
    name: string;
    total: number;
    attended: number;
    percentage: number;
  }>;
  trend: Array<{ label: string; present: number; late: number }>;
  recent: HistoryItem[];
};

/**
 * Attendance statistics for a student. Denominator = CLOSED sessions for the
 * student's section (classes actually held); numerator = the student's marked
 * records (present or late).
 */
export async function getStudentStats(
  studentId: string,
  sectionId: string,
): Promise<StudentStats> {
  const since = new Date();
  since.setDate(since.getDate() - 42);

  const [sessions, records] = await Promise.all([
    prisma.attendanceSession.findMany({
      where: { sectionId, status: "CLOSED" },
      include: { course: true },
      orderBy: { startedAt: "asc" },
    }),
    prisma.attendanceRecord.findMany({
      where: { studentId },
      include: { session: { include: { course: true } } },
    }),
  ]);

  const recBySession = new Map(records.map((r) => [r.sessionId, r]));

  let present = 0;
  let late = 0;
  const courseMap = new Map<
    string,
    { code: string; name: string; total: number; attended: number }
  >();

  for (const s of sessions) {
    const rec = recBySession.get(s.id);
    if (rec) {
      if (rec.status === "LATE") late += 1;
      else present += 1;
    }
    const c =
      courseMap.get(s.courseId) ??
      { code: s.course.code, name: s.course.name, total: 0, attended: 0 };
    c.total += 1;
    if (rec) c.attended += 1;
    courseMap.set(s.courseId, c);
  }

  const total = sessions.length;
  const attended = present + late;
  const absent = Math.max(0, total - attended);
  const percentage = total > 0 ? (attended / total) * 100 : 0;

  const byCourse = [...courseMap.values()]
    .map((c) => ({
      ...c,
      percentage: c.total > 0 ? (c.attended / c.total) * 100 : 0,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));

  const WEEKS = 6;
  const now = new Date();
  const trend = Array.from({ length: WEEKS }, (_, i) => {
    const start = new Date(now);
    start.setDate(now.getDate() - (WEEKS - 1 - i) * 7);
    return { label: format(start, "MMM d"), present: 0, late: 0 };
  });
  for (const r of records) {
    if (r.markedAt < since) continue;
    const diffDays = Math.floor((now.getTime() - r.markedAt.getTime()) / 86_400_000);
    const idx = WEEKS - 1 - Math.floor(diffDays / 7);
    if (idx >= 0 && idx < WEEKS) {
      if (r.status === "LATE") trend[idx]!.late += 1;
      else trend[idx]!.present += 1;
    }
  }

  // Recent items derived from the records already loaded above — avoids a
  // second attendance-records query on the student dashboard.
  const recent: HistoryItem[] = [...records]
    .sort((a, b) => b.markedAt.getTime() - a.markedAt.getTime())
    .slice(0, 5)
    .map((r) => ({
      id: r.id,
      status: r.status,
      markedAt: r.markedAt.toISOString(),
      courseCode: r.session.course.code,
      courseName: r.session.course.name,
      sessionTitle: r.session.title,
    }));

  return {
    overall: { total, attended, present, late, absent, percentage },
    byCourse,
    trend,
    recent,
  };
}

export type HistoryItem = {
  id: string;
  status: "PRESENT" | "LATE" | "ABSENT";
  markedAt: string;
  courseCode: string;
  courseName: string;
  sessionTitle: string;
};

export async function getStudentHistory(studentId: string): Promise<HistoryItem[]> {
  const records = await prisma.attendanceRecord.findMany({
    where: { studentId },
    include: { session: { include: { course: true } } },
    orderBy: { markedAt: "desc" },
  });
  return records.map((r) => ({
    id: r.id,
    status: r.status,
    markedAt: r.markedAt.toISOString(),
    courseCode: r.session.course.code,
    courseName: r.session.course.name,
    sessionTitle: r.session.title,
  }));
}
