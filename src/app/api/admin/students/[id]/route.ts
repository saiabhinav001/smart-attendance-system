import { Role, type Prisma } from "@prisma/client";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ok, handleError, requireApiRole, AppError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { studentUpdateSchema } from "@/lib/validation";

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const admin = await requireApiRole(Role.ADMIN);
    const data = studentUpdateSchema.parse(await req.json());

    const student = await prisma.student.findUnique({ where: { id: params.id } });
    if (!student) throw new AppError("NOT_FOUND", "Student not found", 404);

    const userUpdate: Prisma.UserUpdateInput = {};
    if (data.name) userUpdate.name = data.name;
    if (data.isActive !== undefined) userUpdate.isActive = data.isActive;
    if (data.password) userUpdate.passwordHash = await hash(data.password, 10);

    const updated = await prisma.student.update({
      where: { id: params.id },
      data: {
        ...(data.rollNumber ? { rollNumber: data.rollNumber } : {}),
        ...(data.sectionId ? { section: { connect: { id: data.sectionId } } } : {}),
        ...(Object.keys(userUpdate).length ? { user: { update: userUpdate } } : {}),
      },
      include: { user: true },
    });

    await logAudit({
      action: "USER_UPDATED",
      actorId: admin.id,
      actorRole: admin.role,
      entity: "Student",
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
    const student = await prisma.student.findUnique({ where: { id: params.id } });
    if (!student) throw new AppError("NOT_FOUND", "Student not found", 404);

    // Deleting the user cascades the student profile + attendance records.
    await prisma.user.delete({ where: { id: student.userId } });

    await logAudit({
      action: "USER_DELETED",
      actorId: admin.id,
      actorRole: admin.role,
      entity: "Student",
      entityId: params.id,
    });
    return ok({ id: params.id });
  } catch (e) {
    return handleError(e);
  }
}
