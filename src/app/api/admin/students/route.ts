import { Role } from "@prisma/client";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ok, handleError, requireApiRole } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { studentCreateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiRole(Role.ADMIN);
    const students = await prisma.student.findMany({
      include: { user: true, section: true },
      orderBy: { rollNumber: "asc" },
    });
    return ok(students);
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireApiRole(Role.ADMIN);
    const data = studentCreateSchema.parse(await req.json());
    const passwordHash = await hash(data.password, 10);

    const student = await prisma.student.create({
      data: {
        rollNumber: data.rollNumber,
        section: { connect: { id: data.sectionId } },
        user: {
          create: {
            name: data.name,
            email: data.email.toLowerCase(),
            role: Role.STUDENT,
            passwordHash,
          },
        },
      },
      include: { user: true },
    });

    await logAudit({
      action: "USER_CREATED",
      actorId: admin.id,
      actorRole: admin.role,
      entity: "Student",
      entityId: student.id,
      metadata: { rollNumber: data.rollNumber },
    });
    return ok(student, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
