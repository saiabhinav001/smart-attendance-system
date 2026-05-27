"use client";

import type { Role } from "@prisma/client";
import { Sidebar } from "@/components/layout/sidebar";
import { Navbar } from "@/components/layout/navbar";
import { useUiStore } from "@/store/ui.store";
import { cn } from "@/lib/utils";

export function DashboardShell({
  user,
  children,
}: {
  user: { name: string; email: string; role: Role };
  children: React.ReactNode;
}) {
  const collapsed = useUiStore((s) => s.collapsed);

  return (
    <div className="min-h-screen bg-secondary/30">
      <Sidebar role={user.role} />
      <div
        className={cn(
          "flex min-h-screen flex-col transition-[padding] duration-200",
          collapsed ? "lg:pl-16" : "lg:pl-64",
        )}
      >
        <Navbar user={user} />
        <main className="flex-1 p-3 sm:p-4 lg:p-6">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
