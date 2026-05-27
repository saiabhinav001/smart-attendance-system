import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DepartmentsView, type DepartmentRow } from "@/components/admin/departments-view";

export const dynamic = "force-dynamic";

export default async function DepartmentsPage() {
  await requireRole(Role.ADMIN);

  const departments = await prisma.department.findMany({
    orderBy: { code: "asc" },
    include: { _count: { select: { courses: true, sections: true, faculty: true } } },
  });

  const rows: DepartmentRow[] = departments.map((d) => ({
    id: d.id,
    name: d.name,
    code: d.code,
    courses: d._count.courses,
    sections: d._count.sections,
    faculty: d._count.faculty,
  }));

  return <DepartmentsView rows={rows} />;
}
