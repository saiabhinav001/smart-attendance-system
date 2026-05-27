import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ok, handleError, requireApiRole } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { sectionCreateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiRole(Role.ADMIN);
    const sections = await prisma.section.findMany({
      orderBy: { code: "asc" },
      include: { department: true, _count: { select: { students: true } } },
    });
    return ok(sections);
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireApiRole(Role.ADMIN);
    const data = sectionCreateSchema.parse(await req.json());

    const section = await prisma.section.create({
      data: {
        name: data.name,
        code: data.code,
        year: data.year,
        semester: data.semester,
        department: { connect: { id: data.departmentId } },
      },
    });

    await logAudit({
      action: "ENTITY_CREATED",
      actorId: admin.id,
      actorRole: admin.role,
      entity: "Section",
      entityId: section.id,
      metadata: { code: data.code },
    });
    return ok(section, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
