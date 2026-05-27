import { headers } from "next/headers";
import type { AuditAction, Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type AuditInput = {
  action: AuditAction;
  actorId?: string | null;
  actorRole?: Role | null;
  entity?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
};

/** Persist an audit log entry, capturing request IP + user-agent when available. */
export async function logAudit(input: AuditInput): Promise<void> {
  let ipAddress: string | undefined;
  let userAgent: string | undefined;
  try {
    const h = headers();
    ipAddress = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined;
    userAgent = h.get("user-agent") ?? undefined;
  } catch {
    // headers() unavailable outside a request scope — ignore.
  }

  await prisma.auditLog.create({
    data: {
      action: input.action,
      actorId: input.actorId ?? null,
      actorRole: input.actorRole ?? null,
      entity: input.entity,
      entityId: input.entityId,
      metadata: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      ipAddress,
      userAgent,
    },
  });
}
