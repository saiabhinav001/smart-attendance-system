import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { StudentsView, type StudentRow } from "@/components/admin/students-view";

export const dynamic = "force-dynamic";

export default async function StudentsPage() {
  await requireRole(Role.ADMIN);

  const [students, sections] = await Promise.all([
    prisma.student.findMany({
      include: { user: true, section: true },
      orderBy: { rollNumber: "asc" },
    }),
    prisma.section.findMany({ orderBy: { code: "asc" } }),
  ]);

  const rows: StudentRow[] = students.map((s) => ({
    id: s.id,
    name: s.user.name,
    email: s.user.email,
    rollNumber: s.rollNumber,
    sectionId: s.sectionId,
    sectionLabel: s.section.code,
    active: s.user.isActive,
  }));

  const sectionOptions = sections.map((s) => ({
    value: s.id,
    label: `${s.code} — ${s.name}`,
  }));

  return <StudentsView rows={rows} sectionOptions={sectionOptions} />;
}
