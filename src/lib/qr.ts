import { SignJWT, jwtVerify } from "jose";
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

/** Verify + decode a QR token. Throws on invalid/expired signature. (Phase 7) */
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
