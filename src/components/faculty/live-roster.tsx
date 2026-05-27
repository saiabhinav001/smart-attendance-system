"use client";

import { format } from "date-fns";
import { ShieldAlert, Users } from "lucide-react";
import type { SessionRoster } from "@/lib/faculty";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/states";
import { cn } from "@/lib/utils";

function ConnectionDot({ live, connected }: { live: boolean; connected: boolean }) {
  if (!live) {
    return (
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="h-2 w-2 rounded-full bg-muted-foreground/50" />
        Static
      </span>
    );
  }
  const map = connected
    ? { c: "bg-success", t: "Live" }
    : { c: "bg-warning animate-pulse", t: "Reconnecting" };
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <span className={cn("h-2 w-2 rounded-full", map.c)} />
      {map.t}
    </span>
  );
}

export function LiveRoster({
  roster,
  connected = true,
  live = false,
}: {
  roster: SessionRoster;
  connected?: boolean;
  live?: boolean;
}) {
  const { counts, students, suspicious } = roster;

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4" />
            Attendance roster
          </CardTitle>
          <ConnectionDot live={live} connected={connected} />
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-md border border-border bg-secondary/30 p-2">
              <p className="text-2xl font-semibold text-success">{counts.present}</p>
              <p className="text-xs text-muted-foreground">Present</p>
            </div>
            <div className="rounded-md border border-border bg-secondary/30 p-2">
              <p className="text-2xl font-semibold text-warning-foreground">{counts.late}</p>
              <p className="text-xs text-muted-foreground">Late</p>
            </div>
            <div className="rounded-md border border-border bg-secondary/30 p-2">
              <p className="text-2xl font-semibold text-foreground">
                {counts.marked}
                <span className="text-sm text-muted-foreground">/{counts.total}</span>
              </p>
              <p className="text-xs text-muted-foreground">Marked</p>
            </div>
          </div>

          {students.length === 0 ? (
            <EmptyState
              icon={Users}
              title={live ? "Waiting for students" : "No attendance recorded"}
              description={
                live
                  ? "Marked students will appear here in real time."
                  : "No students were marked present in this session."
              }
            />
          ) : (
            <ul className="max-h-80 space-y-1 overflow-y-auto scrollbar-thin">
              {students.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-secondary/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{s.name}</p>
                    <p className="text-xs text-muted-foreground">{s.rollNumber}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={s.status === "LATE" ? "warning" : "success"}>
                      {s.status}
                    </Badge>
                    <span className="w-12 text-right text-xs text-muted-foreground">
                      {format(new Date(s.markedAt), "HH:mm")}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-4 w-4 text-warning-foreground" />
            Suspicious attempts
          </CardTitle>
        </CardHeader>
        <CardContent>
          {suspicious.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">
              No suspicious attempts detected.
            </p>
          ) : (
            <ul className="space-y-2">
              {suspicious.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2">
                  <Badge variant="warning">{s.action.replace(/_/g, " ")}</Badge>
                  <span className="font-mono text-xs text-muted-foreground">
                    {s.ipAddress ?? "unknown"} · {format(new Date(s.createdAt), "HH:mm")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
