import { Role, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ok, handleError, requireApiRole, AppError } from "@/lib/api";
import { getOwnedSession } from "@/lib/faculty";
import { logAudit } from "@/lib/audit";
import {
  currentWindowIndex,
  windowBounds,
  deriveClassroomCode,
  generateNonce,
  signQrToken,
  QR_TTL_SECONDS,
} from "@/lib/qr";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const user = await requireApiRole(Role.FACULTY);
    const { session } = await getOwnedSession(user.id, params.id);

    if (session.status !== "ACTIVE" || !session.startedAt) {
      throw new AppError("NOT_ACTIVE", "Session is not active", 409);
    }

    const windowIndex = currentWindowIndex(session.startedAt);
    const { issuedAt, expiresAt } = windowBounds(session.startedAt, windowIndex);
    const code = deriveClassroomCode(session.codeSecret, session.id, windowIndex);

    // One ChallengeWindow (and one nonce) per rotation window. Race-safe:
    // read first (common path = window already exists), else create-or-recover.
    // Concurrent QR refreshes that collide on @@unique([sessionId, windowIndex])
    // are caught (P2002) and re-read instead of crashing.
    const where = { sessionId_windowIndex: { sessionId: session.id, windowIndex } };
    let window = await prisma.challengeWindow.findUnique({ where });
    if (!window) {
      try {
        window = await prisma.challengeWindow.upsert({
          where,
          create: {
            sessionId: session.id,
            windowIndex,
            nonce: generateNonce(),
            code,
            issuedAt: new Date(issuedAt),
            expiresAt: new Date(expiresAt),
          },
          update: {},
        });
        await logAudit({
          action: "QR_GENERATED",
          actorId: user.id,
          actorRole: user.role,
          entity: "AttendanceSession",
          entityId: session.id,
          metadata: { windowIndex },
        });
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
          window = await prisma.challengeWindow.findUnique({ where });
        } else {
          throw err;
        }
      }
    }
    if (!window) throw new AppError("QR_ERROR", "Could not issue QR", 500);

    const token = await signQrToken({
      sessionId: session.id,
      facultyId: session.facultyId,
      nonce: window.nonce,
      challengeSeed: session.challengeSeed,
      issuedAt,
      expiresAt,
    });

    return ok({ token, code, windowIndex, issuedAt, expiresAt, ttlSeconds: QR_TTL_SECONDS });
  } catch (e) {
    return handleError(e);
  }
}
