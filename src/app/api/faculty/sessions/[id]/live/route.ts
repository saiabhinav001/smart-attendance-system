import { Role } from "@prisma/client";
import { ok, handleError, requireApiRole } from "@/lib/api";
import { getOwnedSession, getSessionRoster } from "@/lib/faculty";

export const dynamic = "force-dynamic";

/**
 * Live roster snapshot for a session. Polled by the faculty UI every 2s —
 * replaces the long-lived SSE stream, which is incompatible with Vercel's
 * serverless function timeouts.
 */
export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const user = await requireApiRole(Role.FACULTY);
    await getOwnedSession(user.id, params.id);
    const roster = await getSessionRoster(params.id);
    return ok(roster);
  } catch (e) {
    return handleError(e);
  }
}
