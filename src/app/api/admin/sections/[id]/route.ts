import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ok, handleError, requireApiRole } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { sectionUpdateSchema } from "@/lib/validation";

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const admin = await requireApiRole(Role.ADMIN);
    const data = sectionUpdateSchema.parse(await req.json());

    const updated = await prisma.section.update({
      where: { id: params.id },
      data: {
        ...(data.name ? { name: data.name } : {}),
        ...(data.code ? { code: data.code } : {}),
        ...(data.year !== undefined ? { year: data.year } : {}),
        ...(data.semester !== undefined ? { semester: data.semester } : {}),
        ...(data.departmentId
          ? { department: { connect: { id: data.departmentId } } }
          : {}),
      },
    });

    await logAudit({
      action: "ENTITY_UPDATED",
      actorId: admin.id,
      actorRole: admin.role,
      entity: "Section",
      entityId: params.id,
    });
    return ok(updated);
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const admin = await requireApiRole(Role.ADMIN);
    await prisma.section.delete({ where: { id: params.id } });

    await logAudit({
      action: "ENTITY_DELETED",
      actorId: admin.id,
      actorRole: admin.role,
      entity: "Section",
      entityId: params.id,
    });
    return ok({ id: params.id });
  } catch (e) {
    return handleError(e);
  }
}
