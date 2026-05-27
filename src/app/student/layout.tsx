import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { StudentShell } from "@/components/student/student-shell";
import { Toaster } from "@/components/ui/toaster";

// Auth-dependent (reads session cookie) — never statically render on Vercel.
export const dynamic = "force-dynamic";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(Role.STUDENT);

  return (
    <>
      <StudentShell user={{ name: user.name ?? "Student", email: user.email ?? "" }}>
        {children}
      </StudentShell>
      <Toaster />
    </>
  );
}
