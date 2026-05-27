import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleError, requireApiRole } from "@/lib/api";
import { getOwnedSession } from "@/lib/faculty";
import { logAudit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const user = await requireApiRole(Role.FACULTY);
    const { session } = await getOwnedSession(user.id, params.id);

    const records = await prisma.attendanceRecord.findMany({
      where: { sessionId: session.id },
      include: { student: { include: { user: true } } },
      orderBy: { markedAt: "asc" },
    });

    const csv = toCsv(
      ["Roll Number", "Name", "Status", "Marked At"],
      records.map((r) => [
        r.student.rollNumber,
        r.student.user.name,
        r.status,
        r.markedAt.toISOString(),
      ]),
    );

    await logAudit({
      action: "CSV_EXPORTED",
      actorId: user.id,
      actorRole: user.role,
      entity: "AttendanceSession",
      entityId: session.id,
      metadata: { count: records.length },
    });

    const filename = `attendance-${session.course.code}-${session.id.slice(0, 8)}.csv`;
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (e) {
    return handleError(e);
  }
}
