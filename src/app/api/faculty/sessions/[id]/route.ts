import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ok, handleError, requireApiRole, AppError } from "@/lib/api";
import { getOwnedSession } from "@/lib/faculty";
import { logAudit } from "@/lib/audit";
import { sessionStatusSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const user = await requireApiRole(Role.FACULTY);
    const { session } = await getOwnedSession(user.id, params.id);
    return ok(session);
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const user = await requireApiRole(Role.FACULTY);
    const { session } = await getOwnedSession(user.id, params.id);
    const { status } = sessionStatusSchema.parse(await req.json());

    if (status === "ACTIVE" && session.status === "CLOSED") {
      throw new AppError("INVALID_STATE", "A closed session cannot be reopened", 409);
    }

    const updated = await prisma.attendanceSession.update({
      where: { id: params.id },
      data: {
        status,
        ...(status === "ACTIVE" && !session.startedAt ? { startedAt: new Date() } : {}),
        ...(status === "CLOSED" ? { endedAt: new Date() } : {}),
      },
    });

    await logAudit({
      action: status === "CLOSED" ? "SESSION_CLOSED" : "SESSION_CREATED",
      actorId: user.id,
      actorRole: user.role,
      entity: "AttendanceSession",
      entityId: params.id,
      metadata: { status },
    });
    return ok(updated);
  } catch (e) {
    return handleError(e);
  }
}
