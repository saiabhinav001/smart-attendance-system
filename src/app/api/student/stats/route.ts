import { Role } from "@prisma/client";
import { ok, handleError, requireApiRole } from "@/lib/api";
import { getStudentContext, getStudentStats } from "@/lib/student";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireApiRole(Role.STUDENT);
    const student = await getStudentContext(user.id);
    const stats = await getStudentStats(student.id, student.sectionId);
    return ok(stats);
  } catch (e) {
    return handleError(e);
  }
}
