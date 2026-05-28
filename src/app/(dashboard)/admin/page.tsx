import { Role } from "@prisma/client";
import { format } from "date-fns";
import {
  Users,
  GraduationCap,
  BookOpen,
  Layers,
  CalendarClock,
  Percent,
  ShieldAlert,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/shared/page-header";
import { KpiCard } from "@/components/shared/kpi-card";
import { AttendanceChart, type AttendancePoint } from "@/components/charts/attendance-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { formatPercent } from "@/lib/utils";

export const dynamic = "force-dynamic";

const SECURITY_ACTIONS = ["REPLAY_BLOCKED", "CHALLENGE_FAILED", "RATE_LIMITED", "SCAN_REJECTED_EXPIRED", "SCAN_REJECTED_INVALID"];

async function getOverview() {
  const since = new Date();
  since.setDate(since.getDate() - 42);

  // Two bounded batches instead of one 10-query burst, to cap concurrent
  // connections on the pooled (PgBouncer) connection and avoid P2024 timeouts.
  const [studentCount, facultyCount, courseCount, sectionCount, sessionCount] =
    await Promise.all([
      prisma.student.count(),
      prisma.faculty.count(),
      prisma.course.count(),
      prisma.section.count(),
      prisma.attendanceSession.count(),
    ]);

  const [recordCount, closedSessions, studentsBySection, trendRecords, recentSecurity] =
    await Promise.all([
      prisma.attendanceRecord.count(),
      prisma.attendanceSession.findMany({
        where: { status: "CLOSED" },
        select: { sectionId: true },
      }),
      prisma.student.groupBy({ by: ["sectionId"], _count: { _all: true } }),
      prisma.attendanceRecord.findMany({
        where: { markedAt: { gte: since } },
        select: { markedAt: true, status: true },
      }),
      prisma.auditLog.findMany({
        where: { action: { in: SECURITY_ACTIONS as never } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    ]);

  const sizeMap = new Map(studentsBySection.map((s) => [s.sectionId, s._count._all]));
  const expected = closedSessions.reduce((acc, s) => acc + (sizeMap.get(s.sectionId) ?? 0), 0);
  const attendanceRate = expected > 0 ? (recordCount / expected) * 100 : 0;

  const WEEKS = 6;
  const now = new Date();
  const buckets: AttendancePoint[] = Array.from({ length: WEEKS }, (_, i) => {
    const start = new Date(now);
    start.setDate(now.getDate() - (WEEKS - 1 - i) * 7);
    return { label: format(start, "MMM d"), present: 0, late: 0 };
  });
  for (const r of trendRecords) {
    const diffDays = Math.floor((now.getTime() - r.markedAt.getTime()) / 86_400_000);
    const idx = WEEKS - 1 - Math.floor(diffDays / 7);
    if (idx >= 0 && idx < WEEKS) {
      if (r.status === "LATE") buckets[idx]!.late += 1;
      else buckets[idx]!.present += 1;
    }
  }

  return {
    studentCount,
    facultyCount,
    courseCount,
    sectionCount,
    sessionCount,
    attendanceRate,
    trend: buckets,
    recentSecurity,
  };
}

export default async function AdminOverviewPage() {
  await requireRole(Role.ADMIN);

  // Resilient: a transient DB failure renders an error card, not a crash page.
  const o = await getOverview().catch(() => null);
  if (!o) {
    return (
      <div className="space-y-4">
        <PageHeader title="Overview" description="Institution-wide attendance health and security activity." />
        <ErrorState
          title="Dashboard temporarily unavailable"
          description="We couldn't load metrics right now. Please refresh in a moment."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Overview"
        description="Institution-wide attendance health and security activity."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard label="Students" value={o.studentCount} icon={Users} />
        <KpiCard label="Faculty" value={o.facultyCount} icon={GraduationCap} />
        <KpiCard label="Courses" value={o.courseCount} icon={BookOpen} />
        <KpiCard label="Sections" value={o.sectionCount} icon={Layers} />
        <KpiCard label="Sessions" value={o.sessionCount} icon={CalendarClock} />
        <KpiCard
          label="Attendance rate"
          value={formatPercent(o.attendanceRate)}
          icon={Percent}
          accent="success"
          hint="Across closed sessions"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <AttendanceChart title="Attendance — last 6 weeks" data={o.trend} />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="h-4 w-4 text-warning-foreground" />
              Security activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {o.recentSecurity.length === 0 ? (
              <EmptyState
                icon={ShieldAlert}
                title="No suspicious activity"
                description="Replay, rate-limit and challenge failures appear here."
              />
            ) : (
              <ul className="space-y-2.5">
                {o.recentSecurity.map((log) => (
                  <li key={log.id} className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Badge variant="warning">{log.action.replace(/_/g, " ")}</Badge>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {log.ipAddress ?? "unknown IP"}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {format(log.createdAt, "MMM d, HH:mm")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
