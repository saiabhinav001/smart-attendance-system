import { Role } from "@prisma/client";
import { ok, fail, handleError, requireApiRole } from "@/lib/api";
import { getStudentContext } from "@/lib/student";
import { validateScan } from "@/lib/attendance";
import { logAudit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { env } from "@/lib/env";
import { scanSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * Pre-validate a scanned QR: signature + 20s expiry + ACTIVE session +
 * section enrollment. Does not mark attendance — it advances the UX to the
 * classroom-code step (or reports that the student is already marked).
 * Rejections are audited as suspicious attempts and surface on the faculty
 * live roster.
 */
export async function POST(req: Request) {
  try {
    const user = await requireApiRole(Role.STUDENT);
    const student = await getStudentContext(user.id);

    const limit = rateLimit(`scan:${student.id}`, env.RATE_LIMIT_MAX, env.RATE_LIMIT_WINDOW_SECONDS);
    if (!limit.allowed) {
      await logAudit({
        action: "RATE_LIMITED",
        actorId: user.id,
        actorRole: user.role,
        entity: "AttendanceSession",
        metadata: { stage: "scan" },
      });
      return fail("RATE_LIMITED", "Too many attempts. Please wait a moment.", 429);
    }

    const { token } = scanSchema.parse(await req.json());
    const result = await validateScan(token, { id: student.id, sectionId: student.sectionId });

    if (!result.ok) {
      await logAudit({
        action: result.auditAction,
        actorId: user.id,
        actorRole: user.role,
        entity: "AttendanceSession",
        entityId: result.sessionId,
        metadata: { stage: "scan", code: result.code, reason: result.reason },
      });
      return fail(result.code, result.message, result.httpStatus);
    }

    if (result.existingRecordId) {
      return ok({
        stage: "ALREADY_MARKED",
        message: "You are already marked present for this session.",
      });
    }

    return ok({
      stage: "AWAITING_CODE",
      sessionId: result.session.id,
      message: "QR verified. Enter the classroom code shown by your faculty.",
    });
  } catch (e) {
    return handleError(e);
  }
}
