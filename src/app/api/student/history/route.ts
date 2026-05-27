import { Role } from "@prisma/client";
import { ok, handleError, requireApiRole } from "@/lib/api";
import { getStudentContext, getStudentHistory } from "@/lib/student";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireApiRole(Role.STUDENT);
    const student = await getStudentContext(user.id);
    const history = await getStudentHistory(student.id);
    return ok(history);
  } catch (e) {
    return handleError(e);
  }
}
