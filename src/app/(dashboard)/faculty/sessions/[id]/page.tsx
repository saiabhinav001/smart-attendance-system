import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getOwnedSession, getSessionRoster } from "@/lib/faculty";
import { SessionDetail, type SessionInfo } from "@/components/faculty/session-detail";

export const dynamic = "force-dynamic";

export default async function SessionDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const user = await requireRole(Role.FACULTY);

  const owned = await getOwnedSession(user.id, params.id).catch(() => null);
  if (!owned) notFound();

  const roster = await getSessionRoster(params.id);

  const session: SessionInfo = {
    id: owned.session.id,
    title: owned.session.title,
    courseLabel: `${owned.session.course.code} · ${owned.session.course.name}`,
    sectionLabel: owned.session.section.code,
    status: owned.session.status,
  };

  return <SessionDetail session={session} initialRoster={roster} />;
}
