"use client";

import { format } from "date-fns";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Badge, type BadgeProps } from "@/components/ui/badge";

export type AuditLogRow = {
  id: string;
  action: string;
  actorName: string;
  actorRole: string | null;
  entity: string | null;
  ipAddress: string | null;
  createdAt: string;
};

const SECURITY_ACTIONS = new Set([
  "REPLAY_BLOCKED",
  "CHALLENGE_FAILED",
  "RATE_LIMITED",
  "SCAN_REJECTED_EXPIRED",
  "SCAN_REJECTED_INVALID",
]);

function actionVariant(action: string): BadgeProps["variant"] {
  if (SECURITY_ACTIONS.has(action)) return "warning";
  if (action === "ATTENDANCE_MARKED" || action === "LOGIN") return "success";
  if (action.includes("DELETED")) return "destructive";
  return "secondary";
}

export function AuditLogsView({ rows }: { rows: AuditLogRow[] }) {
  const columns: Column<AuditLogRow>[] = [
    {
      key: "createdAt",
      header: "Time",
      sortable: true,
      sortValue: (r) => r.createdAt,
      render: (r) => (
        <span className="whitespace-nowrap text-muted-foreground">
          {format(new Date(r.createdAt), "MMM d, yyyy HH:mm")}
        </span>
      ),
    },
    {
      key: "action",
      header: "Action",
      sortable: true,
      sortValue: (r) => r.action,
      render: (r) => (
        <Badge variant={actionVariant(r.action)}>{r.action.replace(/_/g, " ")}</Badge>
      ),
    },
    {
      key: "actor",
      header: "Actor",
      sortable: true,
      sortValue: (r) => r.actorName,
      render: (r) => (
        <div>
          <p className="font-medium text-foreground">{r.actorName}</p>
          {r.actorRole && (
            <p className="text-xs text-muted-foreground">{r.actorRole}</p>
          )}
        </div>
      ),
    },
    { key: "entity", header: "Entity", render: (r) => r.entity ?? "—" },
    {
      key: "ip",
      header: "IP address",
      render: (r) => (
        <span className="font-mono text-xs text-muted-foreground">
          {r.ipAddress ?? "—"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Audit logs"
        description="Immutable record of authentication, management and security events."
      />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        searchValue={(r) => `${r.action} ${r.actorName} ${r.entity ?? ""} ${r.ipAddress ?? ""}`}
        searchPlaceholder="Search actions, actors, IPs…"
        emptyTitle="No audit events"
      />
    </div>
  );
}
