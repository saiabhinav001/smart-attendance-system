import { Role, Prisma } from "@prisma/client";
import { ok, fail, handleError, requireApiRole } from "@/lib/api";
import { getStudentIdentity } from "@/lib/student";
import { isClassroomCodeValid, attendanceStatusFor } from "@/lib/attendance";
import { verifyChallengeToken, type ChallengePayload } from "@/lib/qr";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { env } from "@/lib/env";
import { verifySchema } from "@/lib/validation";

/**
 * Anti-proxy marking endpoint. Validates the post-scan challenge session token
 * (minted by /scan after the QR passed signature + 20s expiry + session +
 * enrollment checks) rather than the original 20s QR — this removes the
 * "QR expired before code entry" failure without weakening security: the live
 * classroom code is still required and re-checked against the current rotation.
 * Enforces replay (nonce reuse), one-record-per-session, and rate limiting.
 */
export async function POST(req: Request) {
  try {
    const user = await requireApiRole(Role.STUDENT);
    const student = await getStudentIdentity(user.id);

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

    const { challengeSessionToken, code } = verifySchema.parse(await req.json());

    // Validate the challenge session token (120s window) — not the QR.
    let challenge: ChallengePayload | null = null;
    try {
      challenge = await verifyChallengeToken(challengeSessionToken);
    } catch (err) {
      if ((err as { code?: string })?.code === "ERR_JWT_EXPIRED") {
        await audit("SCAN_REJECTED_EXPIRED", undefined, { stage: "challenge" });
        return fail("CHALLENGE_EXPIRED", "Your verification window expired. Please scan again.", 410);
      }
      await audit("SCAN_REJECTED_INVALID", undefined, { stage: "challenge" });
      return fail("QR_INVALID", "Invalid verification token. Please scan again.", 400);
    }
    if (!challenge) {
      return fail("QR_INVALID", "Invalid verification token. Please scan again.", 400);
    }

    // The token must belong to the authenticated student.
    if (challenge.studentId !== student.id) {
      await audit("SCAN_REJECTED_INVALID", challenge.sessionId, { reason: "student_mismatch" });
      return fail("QR_INVALID", "Invalid verification token.", 403);
    }

    // Session must still be ACTIVE.
    const session = await prisma.attendanceSession.findUnique({
      where: { id: challenge.sessionId },
    });
    if (!session) {
      await audit("SCAN_REJECTED_INVALID", challenge.sessionId, { reason: "session_missing" });
      return fail("SESSION_NOT_FOUND", "Attendance session not found.", 404);
    }
    if (session.status !== "ACTIVE") {
      await audit("SCAN_REJECTED_INVALID", session.id, { reason: `status:${session.status}` });
      return fail("SESSION_NOT_ACTIVE", "This session is no longer accepting attendance.", 409);
    }

    // Replay vs duplicate + one-record-per-session guard.
    const existing = await prisma.attendanceRecord.findUnique({
      where: { sessionId_studentId: { sessionId: session.id, studentId: student.id } },
      select: { nonce: true },
    });
    if (existing) {
      if (existing.nonce === challenge.nonce) {
        await audit("REPLAY_BLOCKED", session.id, { nonce: challenge.nonce });
        return fail("REPLAY", "This QR code has already been used.", 409);
      }
      await audit("SCAN_REJECTED_INVALID", session.id, { reason: "duplicate_attendance" });
      return fail("DUPLICATE", "You are already marked present for this session.", 409);
    }

    // Challenge-response: entered code must match the current rotating code.
    if (!isClassroomCodeValid(session, code)) {
      await audit("CHALLENGE_FAILED", session.id, { reason: "wrong_code" });
      return fail("WRONG_CODE", "Incorrect classroom code. Check the screen and retry.", 422);
    }

    const window = await prisma.challengeWindow.findUnique({
      where: { nonce: challenge.nonce },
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
          nonce: challenge.nonce,
        },
      });
    } catch (err) {
      // Unique race: marked between validation and insert.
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
