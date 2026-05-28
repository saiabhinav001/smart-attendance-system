"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Play,
  Square,
  Download,
  Loader2,
  CheckCircle2,
  Clock,
  Users,
  Percent,
  CalendarClock,
} from "lucide-react";
import type { SessionRoster } from "@/lib/faculty";
import { usePoll } from "@/hooks/use-poll";
import { useToast } from "@/hooks/use-toast";
import { PageHeader } from "@/components/shared/page-header";
import { KpiCard } from "@/components/shared/kpi-card";
import { Button } from "@/components/ui/button";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { QrDisplay } from "@/components/faculty/qr-display";
import { LiveRoster } from "@/components/faculty/live-roster";
import { formatPercent } from "@/lib/utils";

type SessionStatus = "SCHEDULED" | "ACTIVE" | "CLOSED";

export type SessionInfo = {
  id: string;
  title: string;
  courseLabel: string;
  sectionLabel: string;
  status: SessionStatus;
};

const STATUS_VARIANT: Record<SessionStatus, BadgeProps["variant"]> = {
  SCHEDULED: "secondary",
  ACTIVE: "success",
  CLOSED: "outline",
};

async function fetchRoster(sessionId: string): Promise<SessionRoster> {
  const res = await fetch(`/api/faculty/sessions/${sessionId}/live`, {
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) throw new Error("roster_unavailable");
  return json.data as SessionRoster;
}

export function SessionDetail({
  session,
  initialRoster,
}: {
  session: SessionInfo;
  initialRoster: SessionRoster;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const live = session.status === "ACTIVE";
  // 10s polling (Vercel-compatible) replaces the SSE stream; usePoll keeps
  // stale data + tolerates transient blips so the indicator stays "Live".
  const poll = usePoll<SessionRoster>(() => fetchRoster(session.id), 10000, live);
  const roster = live && poll.data ? poll.data : initialRoster;
  const { counts } = roster;
  const rate = counts.total > 0 ? (counts.marked / counts.total) * 100 : 0;

  async function changeStatus(next: "ACTIVE" | "CLOSED") {
    setBusy(true);
    const res = await fetch(`/api/faculty/sessions/${session.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    const json = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !json?.ok) {
      toast("Action failed", {
        description: json?.error?.message ?? "Please try again.",
        variant: "destructive",
      });
      return;
    }
    toast(next === "ACTIVE" ? "Session started" : "Session closed", {
      variant: "success",
    });
    router.refresh();
  }

  const canExport = counts.marked > 0 || session.status === "CLOSED";

  return (
    <div className="space-y-4">
      <PageHeader
        title={session.courseLabel}
        description={`${session.title} · ${session.sectionLabel}`}
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Badge variant={STATUS_VARIANT[session.status]}>{session.status}</Badge>
            {session.status === "SCHEDULED" && (
              <Button onClick={() => changeStatus("ACTIVE")} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                Start session
              </Button>
            )}
            {session.status === "ACTIVE" && (
              <Button variant="destructive" onClick={() => changeStatus("CLOSED")} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Square className="h-4 w-4" />}
                End session
              </Button>
            )}
            {canExport && (
              <Button asChild variant="outline">
                <a href={`/api/faculty/sessions/${session.id}/export`}>
                  <Download className="h-4 w-4" />
                  Export CSV
                </a>
              </Button>
            )}
          </div>
        }
      />

      {/* Analytics preview */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Present" value={counts.present} icon={CheckCircle2} accent="success" />
        <KpiCard label="Late" value={counts.late} icon={Clock} accent="warning" />
        <KpiCard label="Marked" value={`${counts.marked}/${counts.total}`} icon={Users} />
        <KpiCard label="Attendance" value={formatPercent(rate)} icon={Percent} accent="success" />
      </div>

      {session.status === "SCHEDULED" && (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <CalendarClock className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium text-foreground">Session not started</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Start the session to display the rotating QR and the live classroom
              code, and to open the live attendance roster.
            </p>
            <Button className="mt-2" onClick={() => changeStatus("ACTIVE")} disabled={busy}>
              <Play className="h-4 w-4" />
              Start session
            </Button>
          </CardContent>
        </Card>
      )}

      {session.status === "ACTIVE" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <QrDisplay sessionId={session.id} />
          <LiveRoster roster={roster} connected={!poll.error} live />
        </div>
      )}

      {session.status === "CLOSED" && (
        <LiveRoster roster={roster} live={false} />
      )}
    </div>
  );
}
