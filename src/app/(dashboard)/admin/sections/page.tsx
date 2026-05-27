import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SectionsView, type SectionRow } from "@/components/admin/sections-view";

export const dynamic = "force-dynamic";

export default async function SectionsPage() {
  await requireRole(Role.ADMIN);

  const [sections, departments] = await Promise.all([
    prisma.section.findMany({
      orderBy: { code: "asc" },
      include: { department: true, _count: { select: { students: true } } },
    }),
    prisma.department.findMany({ orderBy: { code: "asc" } }),
  ]);

  const rows: SectionRow[] = sections.map((s) => ({
    id: s.id,
    name: s.name,
    code: s.code,
    year: s.year,
    semester: s.semester,
    departmentId: s.departmentId,
    departmentLabel: s.department.code,
    students: s._count.students,
  }));

  const departmentOptions = departments.map((d) => ({
    value: d.id,
    label: `${d.code} — ${d.name}`,
  }));

  return <SectionsView rows={rows} departmentOptions={departmentOptions} />;
}
