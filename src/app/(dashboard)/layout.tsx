import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Toaster } from "@/components/ui/toaster";

// Auth-dependent (reads session cookie) — never statically render on Vercel.
export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(Role.ADMIN, Role.FACULTY);

  return (
    <>
      <DashboardShell
        user={{ name: user.name ?? "User", email: user.email ?? "", role: user.role }}
      >
        {children}
      </DashboardShell>
      <Toaster />
    </>
  );
}
