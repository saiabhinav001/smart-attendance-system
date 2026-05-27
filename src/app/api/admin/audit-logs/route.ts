import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ok, handleError, requireApiRole } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await requireApiRole(Role.ADMIN);
    const { searchParams } = new URL(req.url);
    const take = Math.min(Number(searchParams.get("take") ?? 200), 500);

    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take,
      include: { actor: { select: { name: true } } },
    });
    return ok(logs);
  } catch (e) {
    return handleError(e);
  }
}
