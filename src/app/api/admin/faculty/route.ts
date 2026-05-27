import { Role } from "@prisma/client";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ok, handleError, requireApiRole } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { facultyCreateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiRole(Role.ADMIN);
    const faculty = await prisma.faculty.findMany({
      include: { user: true, department: true },
      orderBy: { employeeId: "asc" },
    });
    return ok(faculty);
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireApiRole(Role.ADMIN);
    const data = facultyCreateSchema.parse(await req.json());
    const passwordHash = await hash(data.password, 10);

    const faculty = await prisma.faculty.create({
      data: {
        employeeId: data.employeeId,
        department: { connect: { id: data.departmentId } },
        user: {
          create: {
            name: data.name,
            email: data.email.toLowerCase(),
            role: Role.FACULTY,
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
      entity: "Faculty",
      entityId: faculty.id,
      metadata: { employeeId: data.employeeId },
    });
    return ok(faculty, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
