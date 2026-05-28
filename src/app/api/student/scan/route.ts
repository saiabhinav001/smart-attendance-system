import { Role } from "@prisma/client";
import { ok, fail, handleError, requireApiRole } from "@/lib/api";
import { getStudentIdentity } from "@/lib/student";
import { validateScan } from "@/lib/attendance";
import { signChallengeToken, SCAN_SESSION_TTL_SECONDS } from "@/lib/qr";
import { logAudit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { env } from "@/lib/env";
import { scanSchema } from "@/lib/validation";

/**
 * Validate a scanned QR: signature + 20s expiry + ACTIVE session + section
 * enrollment + duplicate + rate limit. On success it mints a short-lived
 * challenge session token (SCAN_SESSION_TTL_SECONDS) so the student can enter
 * the classroom code without racing the 20s QR expiry. No attendance is marked
 * here. Rejections are audited and surface on the faculty live roster.
 */
export async function POST(req: Request) {
  try {
    const user = await requireApiRole(Role.STUDENT);
    const student = await getStudentIdentity(user.id);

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
        status: "ALREADY_MARKED",
        message: "You are already marked present for this session.",
      });
    }

    const challengeSessionToken = await signChallengeToken({
      sessionId: result.session.id,
      studentId: student.id,
      nonce: result.payload.nonce,
      challengeSeed: result.payload.challengeSeed,
    });

    return ok({
      status: "AWAITING_CODE",
      challengeSessionToken,
      expiresIn: SCAN_SESSION_TTL_SECONDS,
      message: "QR verified. Enter the classroom code shown by your faculty.",
    });
  } catch (e) {
    return handleError(e);
  }
}
