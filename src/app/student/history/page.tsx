import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getStudentContext, getStudentHistory } from "@/lib/student";
import { HistoryList } from "@/components/student/history-list";

export const dynamic = "force-dynamic";

export default async function StudentHistoryPage() {
  const user = await requireRole(Role.STUDENT);
  const student = await getStudentContext(user.id);
  const items = await getStudentHistory(student.id);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Attendance history</h1>
        <p className="text-sm text-muted-foreground">
          Every class you were marked present or late for.
        </p>
      </div>
      <HistoryList items={items} />
    </div>
  );
}
