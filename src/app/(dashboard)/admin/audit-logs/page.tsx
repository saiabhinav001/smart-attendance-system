import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ROLE_LABEL } from "@/lib/roles";
import { AuditLogsView, type AuditLogRow } from "@/components/admin/audit-logs-view";

export const dynamic = "force-dynamic";

export default async function AuditLogsPage() {
  await requireRole(Role.ADMIN);

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { actor: { select: { name: true } } },
  });

  const rows: AuditLogRow[] = logs.map((l) => ({
    id: l.id,
    action: l.action,
    actorName: l.actor?.name ?? "System",
    actorRole: l.actorRole ? ROLE_LABEL[l.actorRole] : null,
    entity: l.entity,
    ipAddress: l.ipAddress,
    createdAt: l.createdAt.toISOString(),
  }));

  return <AuditLogsView rows={rows} />;
}
