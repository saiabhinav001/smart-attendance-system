import { decodeJwt } from "jose";
import type { AttendanceSession, AuditAction } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  verifyQrToken,
  currentWindowIndex,
  deriveClassroomCode,
  type QrPayload,
} from "@/lib/qr";

type RejectAction =
  | "SCAN_REJECTED_INVALID"
  | "SCAN_REJECTED_EXPIRED"
  | "REPLAY_BLOCKED"
  | "CHALLENGE_FAILED";

export type ScanFailure = {
  ok: false;
  code: string;
  message: string;
  httpStatus: number;
  auditAction: RejectAction;
  reason?: string;
  sessionId?: string;
};

export type ScanSuccess = {
  ok: true;
  payload: QrPayload;
  session: AttendanceSession;
  existingRecordId: string | null;
  existingNonce: string | null;
};

export type ScanResult = ScanSuccess | ScanFailure;

/**
 * Anti-proxy validation pipeline shared by /scan (pre-check) and /verify
 * (marking). Enforces: signed JWT signature, 20s expiry, session ACTIVE,
 * section enrollment. Returns whether the student already has a record so the
 * caller can distinguish replay vs duplicate.
 */
export async function validateScan(
  token: string,
  student: { id: string; sectionId: string },
): Promise<ScanResult> {
  let payload: QrPayload;
  try {
    payload = await verifyQrToken(token);
  } catch (err) {
    const code = (err as { code?: string })?.code;
    let sessionId: string | undefined;
    try {
      const decoded = decodeJwt(token);
      if (typeof decoded.sessionId === "string") sessionId = decoded.sessionId;
    } catch {
      /* unparseable token */
    }
    if (code === "ERR_JWT_EXPIRED") {
      return {
        ok: false,
        code: "QR_EXPIRED",
        message: "This QR code has expired. Scan the current one on screen.",
        httpStatus: 410,
        auditAction: "SCAN_REJECTED_EXPIRED",
        sessionId,
      };
    }
    return {
      ok: false,
      code: "QR_INVALID",
      message: "Invalid or tampered QR code.",
      httpStatus: 400,
      auditAction: "SCAN_REJECTED_INVALID",
      reason: "signature",
      sessionId,
    };
  }

  const session = await prisma.attendanceSession.findUnique({
    where: { id: payload.sessionId },
  });
  if (!session) {
    return {
      ok: false,
      code: "SESSION_NOT_FOUND",
      message: "Attendance session not found.",
      httpStatus: 404,
      auditAction: "SCAN_REJECTED_INVALID",
      reason: "session_missing",
      sessionId: payload.sessionId,
    };
  }
  if (session.status !== "ACTIVE") {
    return {
      ok: false,
      code: "SESSION_NOT_ACTIVE",
      message: "This session is not currently accepting attendance.",
      httpStatus: 409,
      auditAction: "SCAN_REJECTED_INVALID",
      reason: `status:${session.status}`,
      sessionId: session.id,
    };
  }
  if (student.sectionId !== session.sectionId) {
    return {
      ok: false,
      code: "NOT_ENROLLED",
      message: "You are not enrolled in this section.",
      httpStatus: 403,
      auditAction: "SCAN_REJECTED_INVALID",
      reason: "section_mismatch",
      sessionId: session.id,
    };
  }

  const existing = await prisma.attendanceRecord.findUnique({
    where: { sessionId_studentId: { sessionId: session.id, studentId: student.id } },
    select: { id: true, nonce: true },
  });

  return {
    ok: true,
    payload,
    session,
    existingRecordId: existing?.id ?? null,
    existingNonce: existing?.nonce ?? null,
  };
}

/**
 * Validate the student-entered classroom code against the faculty's CURRENT
 * rotating code. The immediately-previous window is also accepted as a small
 * grace for the seconds spent typing across a rotation boundary.
 */
export function isClassroomCodeValid(
  session: { id: string; codeSecret: string; startedAt: Date | null },
  code: string,
): boolean {
  if (!session.startedAt) return false;
  const idx = currentWindowIndex(session.startedAt);
  const trimmed = code.trim();
  const candidates = [deriveClassroomCode(session.codeSecret, session.id, idx)];
  if (idx > 0) {
    candidates.push(deriveClassroomCode(session.codeSecret, session.id, idx - 1));
  }
  return candidates.includes(trimmed);
}

export function attendanceStatusFor(startedAt: Date | null): "PRESENT" | "LATE" {
  if (!startedAt) return "PRESENT";
  const minutes = (Date.now() - startedAt.getTime()) / 60_000;
  return minutes > 10 ? "LATE" : "PRESENT";
}

export const SUSPICIOUS_ACTIONS: AuditAction[] = [
  "REPLAY_BLOCKED",
  "CHALLENGE_FAILED",
  "RATE_LIMITED",
  "SCAN_REJECTED_EXPIRED",
  "SCAN_REJECTED_INVALID",
];
