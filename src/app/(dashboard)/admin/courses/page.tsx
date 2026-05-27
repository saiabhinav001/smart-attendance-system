import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CoursesView, type CourseRow } from "@/components/admin/courses-view";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  await requireRole(Role.ADMIN);

  const [courses, departments] = await Promise.all([
    prisma.course.findMany({ include: { department: true }, orderBy: { code: "asc" } }),
    prisma.department.findMany({ orderBy: { code: "asc" } }),
  ]);

  const rows: CourseRow[] = courses.map((c) => ({
    id: c.id,
    name: c.name,
    code: c.code,
    credits: c.credits,
    departmentId: c.departmentId,
    departmentLabel: c.department.code,
  }));

  const departmentOptions = departments.map((d) => ({
    value: d.id,
    label: `${d.code} — ${d.name}`,
  }));

  return <CoursesView rows={rows} departmentOptions={departmentOptions} />;
}
