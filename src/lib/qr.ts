import { SignJWT, jwtVerify, compactVerify, decodeJwt } from "jose";
import { createHmac, randomBytes } from "node:crypto";
import { env } from "@/lib/env";

/**
 * QR security engine — token signing + rotating classroom-code derivation.
 *
 * The QR encodes a short-lived signed JWT. The visible classroom code is
 * derived from a per-session SECRET that never leaves the server, so it cannot
 * be recomputed from a captured QR — only someone physically in the room can
 * read and type it. Student-side verification lands in Phase 7.
 */
const secret = new TextEncoder().encode(env.QR_JWT_SECRET);
const TTL_SECONDS = env.QR_TOKEN_TTL_SECONDS;
const CODE_LENGTH = env.CHALLENGE_CODE_LENGTH;

export type QrPayload = {
  sessionId: string;
  facultyId: string;
  nonce: string;
  challengeSeed: string;
  issuedAt: number; // epoch ms
  expiresAt: number; // epoch ms
};

/** Window index for `now` relative to the session start (TTL-second buckets). */
export function currentWindowIndex(startedAt: Date, now: number = Date.now()): number {
  return Math.max(0, Math.floor((now - startedAt.getTime()) / (TTL_SECONDS * 1000)));
}

export function windowBounds(startedAt: Date, windowIndex: number) {
  const issuedAt = startedAt.getTime() + windowIndex * TTL_SECONDS * 1000;
  return { issuedAt, expiresAt: issuedAt + TTL_SECONDS * 1000 };
}

export function generateNonce(): string {
  return randomBytes(16).toString("hex");
}

export function generateSessionSecrets() {
  return {
    challengeSeed: randomBytes(12).toString("hex"),
    codeSecret: randomBytes(24).toString("hex"),
  };
}

/** Deterministic rotating classroom code for a session window. */
export function deriveClassroomCode(
  codeSecret: string,
  sessionId: string,
  windowIndex: number,
): string {
  const digest = createHmac("sha256", codeSecret)
    .update(`${sessionId}:${windowIndex}`)
    .digest("hex");
  const mod = 10 ** CODE_LENGTH;
  const num = parseInt(digest.slice(0, 12), 16) % mod;
  return num.toString().padStart(CODE_LENGTH, "0");
}

export async function signQrToken(payload: QrPayload): Promise<string> {
  return new SignJWT({
    sessionId: payload.sessionId,
    facultyId: payload.facultyId,
    nonce: payload.nonce,
    challengeSeed: payload.challengeSeed,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(Math.floor(payload.issuedAt / 1000))
    .setExpirationTime(Math.floor(payload.expiresAt / 1000))
    .sign(secret);
}

/**
 * Verify the QR's HMAC signature ONLY — does not enforce `exp`.
 *
 * The QR is for session identification, not the attendance expiry gate. The
 * real time-gate is the live rotating classroom code (re-checked at verify) and
 * the session's ACTIVE state. Using signature-only verification removes the
 * SCAN_REJECTED_EXPIRED false positives caused by the QR aging out during the
 * camera decode / network round-trip.
 */
export async function verifyQrSignature(token: string): Promise<QrPayload> {
  await compactVerify(token, secret, { algorithms: ["HS256"] }); // throws on bad signature
  const c = decodeJwt(token);
  return {
    sessionId: String(c.sessionId),
    facultyId: String(c.facultyId),
    nonce: String(c.nonce),
    challengeSeed: String(c.challengeSeed),
    issuedAt: Number(c.iat) * 1000,
    expiresAt: Number(c.exp) * 1000,
  };
}

/** Full verify incl. expiry — retained for completeness; not used as a gate. */
export async function verifyQrToken(token: string): Promise<QrPayload> {
  const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
  return {
    sessionId: String(payload.sessionId),
    facultyId: String(payload.facultyId),
    nonce: String(payload.nonce),
    challengeSeed: String(payload.challengeSeed),
    issuedAt: Number(payload.iat) * 1000,
    expiresAt: Number(payload.exp) * 1000,
  };
}

export const QR_TTL_SECONDS = TTL_SECONDS;
const SCAN_SESSION_TTL = env.SCAN_SESSION_TTL_SECONDS;
export const SCAN_SESSION_TTL_SECONDS = SCAN_SESSION_TTL;

/**
 * Challenge session token, minted AFTER a QR passes scan validation. It carries
 * the validated context and lives for SCAN_SESSION_TTL_SECONDS (120s) so the
 * student has time to enter the classroom code without the 20s QR expiring.
 * Anti-proxy strength is preserved: the live classroom code is still required
 * (and re-checked) at verification time.
 */
export type ChallengePayload = {
  sessionId: string;
  studentId: string;
  nonce: string;
  challengeSeed: string;
};

export async function signChallengeToken(p: ChallengePayload): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    purpose: "scan_challenge",
    sessionId: p.sessionId,
    studentId: p.studentId,
    nonce: p.nonce,
    challengeSeed: p.challengeSeed,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(now)
    .setExpirationTime(now + SCAN_SESSION_TTL)
    .sign(secret);
}

export async function verifyChallengeToken(token: string): Promise<ChallengePayload> {
  const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
  if (payload.purpose !== "scan_challenge") {
    throw new Error("INVALID_TOKEN_PURPOSE");
  }
  return {
    sessionId: String(payload.sessionId),
    studentId: String(payload.studentId),
    nonce: String(payload.nonce),
    challengeSeed: String(payload.challengeSeed),
  };
}
