import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FacultyView, type FacultyRow } from "@/components/admin/faculty-view";

export const dynamic = "force-dynamic";

export default async function FacultyPage() {
  await requireRole(Role.ADMIN);

  const [faculty, departments] = await Promise.all([
    prisma.faculty.findMany({
      include: { user: true, department: true },
      orderBy: { employeeId: "asc" },
    }),
    prisma.department.findMany({ orderBy: { code: "asc" } }),
  ]);

  const rows: FacultyRow[] = faculty.map((f) => ({
    id: f.id,
    name: f.user.name,
    email: f.user.email,
    employeeId: f.employeeId,
    departmentId: f.departmentId,
    departmentLabel: f.department.code,
    active: f.user.isActive,
  }));

  const departmentOptions = departments.map((d) => ({
    value: d.id,
    label: `${d.code} — ${d.name}`,
  }));

  return <FacultyView rows={rows} departmentOptions={departmentOptions} />;
}
