"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  Building2,
  Layers,
  ScrollText,
  CalendarClock,
  X,
} from "lucide-react";
import type { Role } from "@prisma/client";
import { useUiStore } from "@/store/ui.store";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean };

const NAV: Record<Role, NavItem[]> = {
  ADMIN: [
    { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
    { href: "/admin/students", label: "Students", icon: Users },
    { href: "/admin/faculty", label: "Faculty", icon: GraduationCap },
    { href: "/admin/courses", label: "Courses", icon: BookOpen },
    { href: "/admin/departments", label: "Departments", icon: Building2 },
    { href: "/admin/sections", label: "Sections", icon: Layers },
    { href: "/admin/audit-logs", label: "Audit logs", icon: ScrollText },
  ],
  FACULTY: [
    { href: "/faculty", label: "Overview", icon: LayoutDashboard, exact: true },
    { href: "/faculty/sessions", label: "Sessions", icon: CalendarClock },
  ],
  STUDENT: [],
};

function NavLinks({ role, collapsed }: { role: Role; collapsed: boolean }) {
  const pathname = usePathname();
  const setMobileOpen = useUiStore((s) => s.setMobileOpen);

  return (
    <nav className="flex flex-1 flex-col gap-1 px-2 py-3">
      {NAV[role].map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            title={collapsed ? item.label : undefined}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              collapsed && "justify-center px-0",
            )}
          >
            <item.icon className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand({ collapsed }: { collapsed: boolean }) {
  return (
    <div className={cn("flex h-14 items-center gap-2 border-b border-border px-4", collapsed && "justify-center px-0")}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <GraduationCap className="h-5 w-5" />
      </div>
      {!collapsed && <span className="text-sm font-semibold tracking-tight">Smart Attendance</span>}
    </div>
  );
}

export function Sidebar({ role }: { role: Role }) {
  const collapsed = useUiStore((s) => s.collapsed);
  const mobileOpen = useUiStore((s) => s.mobileOpen);
  const setMobileOpen = useUiStore((s) => s.setMobileOpen);

  return (
    <>
      {/* Desktop */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-border bg-card transition-[width] duration-200 lg:flex",
          collapsed ? "w-16" : "w-64",
        )}
      >
        <Brand collapsed={collapsed} />
        <NavLinks role={role} collapsed={collapsed} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col border-r border-border bg-card shadow-card">
            <div className="flex items-center justify-between border-b border-border pr-2">
              <Brand collapsed={false} />
              <button
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-2 text-muted-foreground hover:bg-secondary"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavLinks role={role} collapsed={false} />
          </aside>
        </div>
      )}
    </>
  );
}
