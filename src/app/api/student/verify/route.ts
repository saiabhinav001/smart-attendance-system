import { Role, Prisma } from "@prisma/client";
import { ok, fail, handleError, requireApiRole } from "@/lib/api";
import { getStudentContext } from "@/lib/student";
import {
  validateScan,
  isClassroomCodeValid,
  attendanceStatusFor,
} from "@/lib/attendance";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { env } from "@/lib/env";
import { verifySchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * Production anti-proxy marking endpoint. Re-runs the full validation pipeline
 * (signature, 20s expiry, ACTIVE session, enrollment), then enforces:
 *  - replay protection: a QR nonce already used by this student is rejected
 *  - one attendance per student per session (app guard + DB unique constraint)
 *  - challenge-response: entered code must match the current rotating code
 * On success it writes the AttendanceRecord; the faculty SSE roster reflects it
 * on its next tick. Every rejection is audited as a suspicious attempt.
 */
export async function POST(req: Request) {
  try {
    const user = await requireApiRole(Role.STUDENT);
    const student = await getStudentContext(user.id);

    const audit = (
      action: Parameters<typeof logAudit>[0]["action"],
      sessionId: string | undefined,
      metadata: Record<string, unknown>,
    ) =>
      logAudit({
        action,
        actorId: user.id,
        actorRole: user.role,
        entity: "AttendanceSession",
        entityId: sessionId,
        metadata,
      });

    const limit = rateLimit(`verify:${student.id}`, env.RATE_LIMIT_MAX, env.RATE_LIMIT_WINDOW_SECONDS);
    if (!limit.allowed) {
      await audit("RATE_LIMITED", undefined, { stage: "verify" });
      return fail("RATE_LIMITED", "Too many attempts. Please wait a moment.", 429);
    }

    const { token, code } = verifySchema.parse(await req.json());
    const result = await validateScan(token, { id: student.id, sectionId: student.sectionId });

    if (!result.ok) {
      await audit(result.auditAction, result.sessionId, {
        stage: "verify",
        code: result.code,
        reason: result.reason,
      });
      return fail(result.code, result.message, result.httpStatus);
    }

    const { session, payload, existingRecordId, existingNonce } = result;

    // Replay vs duplicate. Same nonce reused -> replay; otherwise already marked.
    if (existingRecordId) {
      if (existingNonce === payload.nonce) {
        await audit("REPLAY_BLOCKED", session.id, { nonce: payload.nonce });
        return fail("REPLAY", "This QR code has already been used.", 409);
      }
      await audit("SCAN_REJECTED_INVALID", session.id, { reason: "duplicate_attendance" });
      return fail("DUPLICATE", "You are already marked present for this session.", 409);
    }

    // Challenge-response: live classroom code must match the current rotation.
    if (!isClassroomCodeValid(session, code)) {
      await audit("CHALLENGE_FAILED", session.id, { reason: "wrong_code" });
      return fail("WRONG_CODE", "Incorrect classroom code. Check the screen and retry.", 422);
    }

    const window = await prisma.challengeWindow.findUnique({
      where: { nonce: payload.nonce },
      select: { id: true },
    });
    const status = attendanceStatusFor(session.startedAt);

    try {
      await prisma.attendanceRecord.create({
        data: {
          sessionId: session.id,
          studentId: student.id,
          challengeWindowId: window?.id ?? null,
          status,
          nonce: payload.nonce,
        },
      });
    } catch (err) {
      // Unique race: someone/something marked between validation and insert.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        await audit("SCAN_REJECTED_INVALID", session.id, { reason: "duplicate_attendance_race" });
        return fail("DUPLICATE", "You are already marked present for this session.", 409);
      }
      throw err;
    }

    await audit("ATTENDANCE_MARKED", session.id, { status, rollNumber: student.rollNumber });

    return ok({
      status: "MARKED",
      attendanceStatus: status,
      message: status === "LATE" ? "Marked present (late)." : "Attendance recorded.",
    });
  } catch (e) {
    return handleError(e);
  }
}
