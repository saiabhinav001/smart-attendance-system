import { Role, type Prisma } from "@prisma/client";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ok, handleError, requireApiRole, AppError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { facultyUpdateSchema } from "@/lib/validation";

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const admin = await requireApiRole(Role.ADMIN);
    const data = facultyUpdateSchema.parse(await req.json());

    const faculty = await prisma.faculty.findUnique({ where: { id: params.id } });
    if (!faculty) throw new AppError("NOT_FOUND", "Faculty not found", 404);

    const userUpdate: Prisma.UserUpdateInput = {};
    if (data.name) userUpdate.name = data.name;
    if (data.isActive !== undefined) userUpdate.isActive = data.isActive;
    if (data.password) userUpdate.passwordHash = await hash(data.password, 10);

    const updated = await prisma.faculty.update({
      where: { id: params.id },
      data: {
        ...(data.employeeId ? { employeeId: data.employeeId } : {}),
        ...(data.departmentId
          ? { department: { connect: { id: data.departmentId } } }
          : {}),
        ...(Object.keys(userUpdate).length ? { user: { update: userUpdate } } : {}),
      },
      include: { user: true },
    });

    await logAudit({
      action: "USER_UPDATED",
      actorId: admin.id,
      actorRole: admin.role,
      entity: "Faculty",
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
    const faculty = await prisma.faculty.findUnique({ where: { id: params.id } });
    if (!faculty) throw new AppError("NOT_FOUND", "Faculty not found", 404);

    await prisma.user.delete({ where: { id: faculty.userId } });

    await logAudit({
      action: "USER_DELETED",
      actorId: admin.id,
      actorRole: admin.role,
      entity: "Faculty",
      entityId: params.id,
    });
    return ok({ id: params.id });
  } catch (e) {
    return handleError(e);
  }
}
