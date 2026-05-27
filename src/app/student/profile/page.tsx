import { Role } from "@prisma/client";
import { Hash, Layers, Building2, Mail } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getStudentContext, getStudentStats } from "@/lib/student";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { SignOutButton } from "@/components/student/sign-out-button";
import { initials, formatPercent } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentProfilePage() {
  const user = await requireRole(Role.STUDENT);
  const student = await getStudentContext(user.id);
  const stats = await getStudentStats(student.id, student.sectionId);

  const rows = [
    { icon: Mail, label: "Email", value: student.user.email },
    { icon: Hash, label: "Roll number", value: student.rollNumber },
    { icon: Layers, label: "Section", value: `${student.section.code} — ${student.section.name}` },
    { icon: Building2, label: "Department", value: student.section.department.name },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col items-center gap-2 p-4 text-center">
          <Avatar className="h-16 w-16">
            <AvatarFallback className="text-lg">{initials(student.user.name)}</AvatarFallback>
          </Avatar>
          <div>
            <p className="text-base font-semibold">{student.user.name}</p>
            <p className="text-sm text-muted-foreground">{student.rollNumber}</p>
          </div>
          <Badge variant={stats.overall.percentage >= 75 ? "success" : "warning"}>
            {formatPercent(stats.overall.percentage)} attendance
          </Badge>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-secondary text-muted-foreground">
                <r.icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{r.label}</p>
                <p className="truncate text-sm font-medium text-foreground">{r.value}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Attendance summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div>
              <p className="text-lg font-semibold text-foreground">{stats.overall.total}</p>
              <p className="text-xs text-muted-foreground">Classes</p>
            </div>
            <div>
              <p className="text-lg font-semibold text-success">{stats.overall.present}</p>
              <p className="text-xs text-muted-foreground">Present</p>
            </div>
            <div>
              <p className="text-lg font-semibold text-warning-foreground">{stats.overall.late}</p>
              <p className="text-xs text-muted-foreground">Late</p>
            </div>
            <div>
              <p className="text-lg font-semibold text-destructive">{stats.overall.absent}</p>
              <p className="text-xs text-muted-foreground">Absent</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <SignOutButton className="w-full" />
    </div>
  );
}
