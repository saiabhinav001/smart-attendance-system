import Link from "next/link";
import { Role } from "@prisma/client";
import { format } from "date-fns";
import { QrCode, ArrowRight, CheckCircle2, Clock, CalendarX, BookOpen } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getStudentContext, getStudentStats } from "@/lib/student";
import { AttendanceRing } from "@/components/student/attendance-ring";
import { AttendanceChart } from "@/components/charts/attendance-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/shared/states";

export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
  const user = await requireRole(Role.STUDENT);

  // Resilient: a transient DB failure renders an error card, not a crash page.
  const data = await (async () => {
    const student = await getStudentContext(user.id);
    const stats = await getStudentStats(student.id, student.sectionId);
    return { student, stats };
  })().catch(() => null);

  if (!data) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
        <ErrorState
          title="Couldn't load your attendance"
          description="Please refresh in a moment."
        />
      </div>
    );
  }

  const { student, stats } = data;
  const recent = stats.recent.slice(0, 4);
  const firstName = user.name?.split(" ")[0] ?? "Student";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Welcome back</p>
          <h1 className="text-xl font-semibold tracking-tight">{firstName}</h1>
        </div>
        <Badge variant="secondary">{student.section.code}</Badge>
      </div>

      {/* Attendance ring + summary */}
      <Card>
        <CardContent className="flex flex-col items-center gap-4 p-4">
          <AttendanceRing value={stats.overall.percentage} />
          <div className="grid w-full grid-cols-3 gap-2 text-center">
            <div className="rounded-md border border-border bg-secondary/30 p-2">
              <p className="text-lg font-semibold text-success">{stats.overall.present}</p>
              <p className="text-xs text-muted-foreground">Present</p>
            </div>
            <div className="rounded-md border border-border bg-secondary/30 p-2">
              <p className="text-lg font-semibold text-warning-foreground">{stats.overall.late}</p>
              <p className="text-xs text-muted-foreground">Late</p>
            </div>
            <div className="rounded-md border border-border bg-secondary/30 p-2">
              <p className="text-lg font-semibold text-destructive">{stats.overall.absent}</p>
              <p className="text-xs text-muted-foreground">Absent</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Scan CTA */}
      <Button asChild className="h-12 w-full text-base">
        <Link href="/student/scan">
          <QrCode className="h-5 w-5" />
          Scan to mark attendance
        </Link>
      </Button>

      {/* By course */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4" />
            By course
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {stats.byCourse.length === 0 ? (
            <p className="text-sm text-muted-foreground">No course data yet.</p>
          ) : (
            stats.byCourse.map((c) => (
              <div key={c.code} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-foreground">{c.code}</span>
                  <span className="text-xs text-muted-foreground">
                    {c.attended}/{c.total} · {c.percentage.toFixed(0)}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.min(100, c.percentage)}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <AttendanceChart title="Last 6 weeks" data={stats.trend} />

      {/* Recent history */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Recent activity</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link href="/student/history">
              View all
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <EmptyState
              icon={CalendarX}
              title="No activity yet"
              description="Marked classes will show up here."
            />
          ) : (
            <ul className="space-y-2">
              {recent.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {r.courseCode} · {r.sessionTitle}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(r.markedAt), "MMM d · HH:mm")}
                    </p>
                  </div>
                  {r.status === "LATE" ? (
                    <Clock className="h-4 w-4 text-warning-foreground" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-success" />
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
