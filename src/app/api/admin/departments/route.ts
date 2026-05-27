import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ok, handleError, requireApiRole } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { departmentCreateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiRole(Role.ADMIN);
    const departments = await prisma.department.findMany({
      orderBy: { code: "asc" },
      include: { _count: { select: { courses: true, sections: true, faculty: true } } },
    });
    return ok(departments);
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireApiRole(Role.ADMIN);
    const data = departmentCreateSchema.parse(await req.json());

    const department = await prisma.department.create({ data });

    await logAudit({
      action: "ENTITY_CREATED",
      actorId: admin.id,
      actorRole: admin.role,
      entity: "Department",
      entityId: department.id,
      metadata: { code: data.code },
    });
    return ok(department, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
