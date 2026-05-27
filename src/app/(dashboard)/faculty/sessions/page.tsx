import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getFacultyProfile } from "@/lib/faculty";
import { SessionsView, type SessionRow } from "@/components/faculty/sessions-view";

export const dynamic = "force-dynamic";

export default async function FacultySessionsPage() {
  const user = await requireRole(Role.FACULTY);
  const faculty = await getFacultyProfile(user.id);

  const [sessions, courses, sections] = await Promise.all([
    prisma.attendanceSession.findMany({
      where: { facultyId: faculty.id },
      include: { course: true, section: true, _count: { select: { records: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.course.findMany({ where: { departmentId: faculty.departmentId }, orderBy: { code: "asc" } }),
    prisma.section.findMany({ where: { departmentId: faculty.departmentId }, orderBy: { code: "asc" } }),
  ]);

  const rows: SessionRow[] = sessions.map((s) => ({
    id: s.id,
    title: s.title,
    courseLabel: `${s.course.code} — ${s.course.name}`,
    sectionLabel: s.section.code,
    status: s.status,
    records: s._count.records,
    createdAt: s.createdAt.toISOString(),
  }));

  const courseOptions = courses.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` }));
  const sectionOptions = sections.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` }));

  return (
    <SessionsView rows={rows} courseOptions={courseOptions} sectionOptions={sectionOptions} />
  );
}
