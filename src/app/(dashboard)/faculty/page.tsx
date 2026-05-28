import Link from "next/link";
import { Role } from "@prisma/client";
import { format } from "date-fns";
import { CalendarClock, Activity, CheckSquare, Percent, ArrowRight } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getFacultyProfile } from "@/lib/faculty";
import { PageHeader } from "@/components/shared/page-header";
import { KpiCard } from "@/components/shared/kpi-card";
import { AttendanceChart, type AttendancePoint } from "@/components/charts/attendance-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

async function loadOverview(userId: string) {
  const faculty = await getFacultyProfile(userId);

  const since = new Date();
  since.setDate(since.getDate() - 42);

  const [sessions, activeCount, recordCount, trendRecords] = await Promise.all([
    prisma.attendanceSession.findMany({
      where: { facultyId: faculty.id },
      include: {
        course: true,
        section: { include: { _count: { select: { students: true } } } },
        _count: { select: { records: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.attendanceSession.count({ where: { facultyId: faculty.id, status: "ACTIVE" } }),
    prisma.attendanceRecord.count({ where: { session: { facultyId: faculty.id } } }),
    prisma.attendanceRecord.findMany({
      where: { session: { facultyId: faculty.id }, markedAt: { gte: since } },
      select: { markedAt: true, status: true },
    }),
  ]);

  const closed = sessions.filter((s) => s.status === "CLOSED");
  const expected = closed.reduce((a, s) => a + s.section._count.students, 0);
  const closedMarked = closed.reduce((a, s) => a + s._count.records, 0);
  const rate = expected > 0 ? (closedMarked / expected) * 100 : 0;

  const WEEKS = 6;
  const now = new Date();
  const trend: AttendancePoint[] = Array.from({ length: WEEKS }, (_, i) => {
    const start = new Date(now);
    start.setDate(now.getDate() - (WEEKS - 1 - i) * 7);
    return { label: format(start, "MMM d"), present: 0, late: 0 };
  });
  for (const r of trendRecords) {
    const diffDays = Math.floor((now.getTime() - r.markedAt.getTime()) / 86_400_000);
    const idx = WEEKS - 1 - Math.floor(diffDays / 7);
    if (idx >= 0 && idx < WEEKS) {
      if (r.status === "LATE") trend[idx]!.late += 1;
      else trend[idx]!.present += 1;
    }
  }

  return {
    departmentName: faculty.department.name,
    sessions,
    activeCount,
    recordCount,
    rate,
    trend,
    recent: sessions.slice(0, 6),
  };
}

export default async function FacultyOverviewPage() {
  const user = await requireRole(Role.FACULTY);

  // Resilient: a transient DB failure renders an error card, not a crash page.
  const data = await loadOverview(user.id).catch(() => null);
  if (!data) {
    return (
      <div className="space-y-4">
        <PageHeader title="Overview" description="Attendance overview" />
        <ErrorState
          title="Dashboard temporarily unavailable"
          description="We couldn't load your sessions right now. Please refresh in a moment."
        />
      </div>
    );
  }
  const { departmentName, sessions, activeCount, recordCount, rate, trend, recent } = data;

  return (
    <div className="space-y-4">
      <PageHeader
        title={`Welcome, ${user.name?.split(" ")[0] ?? "Faculty"}`}
        description={`${departmentName} · attendance overview`}
        action={
          <Button asChild>
            <Link href="/faculty/sessions">
              Manage sessions
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Sessions" value={sessions.length} icon={CalendarClock} />
        <KpiCard label="Active now" value={activeCount} icon={Activity} accent="success" />
        <KpiCard label="Attendance marks" value={recordCount} icon={CheckSquare} />
        <KpiCard label="Attendance rate" value={`${rate.toFixed(1)}%`} icon={Percent} accent="success" />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <AttendanceChart title="Your attendance — last 6 weeks" data={trend} />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent sessions</CardTitle>
          </CardHeader>
          <CardContent>
            {recent.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="No sessions yet"
                description="Create a session to start taking attendance."
              />
            ) : (
              <ul className="space-y-1">
                {recent.map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/faculty/sessions/${s.id}`}
                      className="flex items-center justify-between gap-2 rounded-md px-2 py-2 transition-colors hover:bg-secondary"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {s.course.code} · {s.title}
                        </p>
                        <p className="text-xs text-muted-foreground">{s.section.code}</p>
                      </div>
                      <Badge
                        variant={
                          s.status === "ACTIVE"
                            ? "success"
                            : s.status === "CLOSED"
                              ? "outline"
                              : "secondary"
                        }
                      >
                        {s.status}
                      </Badge>
                    </Link>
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
