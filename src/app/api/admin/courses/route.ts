import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ok, handleError, requireApiRole } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { courseCreateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiRole(Role.ADMIN);
    const courses = await prisma.course.findMany({
      include: { department: true },
      orderBy: { code: "asc" },
    });
    return ok(courses);
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireApiRole(Role.ADMIN);
    const data = courseCreateSchema.parse(await req.json());

    const course = await prisma.course.create({
      data: {
        name: data.name,
        code: data.code,
        credits: data.credits,
        department: { connect: { id: data.departmentId } },
      },
    });

    await logAudit({
      action: "ENTITY_CREATED",
      actorId: admin.id,
      actorRole: admin.role,
      entity: "Course",
      entityId: course.id,
      metadata: { code: data.code },
    });
    return ok(course, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
