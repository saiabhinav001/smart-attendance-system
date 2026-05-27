import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ok, handleError, requireApiRole, AppError } from "@/lib/api";
import { getFacultyProfile } from "@/lib/faculty";
import { logAudit } from "@/lib/audit";
import { generateSessionSecrets } from "@/lib/qr";
import { sessionCreateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireApiRole(Role.FACULTY);
    const faculty = await getFacultyProfile(user.id);
    const sessions = await prisma.attendanceSession.findMany({
      where: { facultyId: faculty.id },
      include: {
        course: true,
        section: true,
        _count: { select: { records: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return ok(sessions);
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireApiRole(Role.FACULTY);
    const faculty = await getFacultyProfile(user.id);
    const data = sessionCreateSchema.parse(await req.json());

    const [course, section] = await Promise.all([
      prisma.course.findUnique({ where: { id: data.courseId } }),
      prisma.section.findUnique({ where: { id: data.sectionId } }),
    ]);
    if (!course) throw new AppError("INVALID_COURSE", "Course not found", 422);
    if (!section) throw new AppError("INVALID_SECTION", "Section not found", 422);

    const { challengeSeed, codeSecret } = generateSessionSecrets();
    const session = await prisma.attendanceSession.create({
      data: {
        title: data.title,
        courseId: data.courseId,
        sectionId: data.sectionId,
        facultyId: faculty.id,
        challengeSeed,
        codeSecret,
      },
    });

    await logAudit({
      action: "SESSION_CREATED",
      actorId: user.id,
      actorRole: user.role,
      entity: "AttendanceSession",
      entityId: session.id,
      metadata: { course: course.code, section: section.code },
    });
    return ok(session, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
