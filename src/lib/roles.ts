import type { Role } from "@prisma/client";

/** Landing route per role. Used by login redirect, middleware and `/`. */
export const ROLE_HOME: Record<Role, string> = {
  ADMIN: "/admin",
  FACULTY: "/faculty",
  STUDENT: "/student",
};

export function roleHome(role?: Role | null): string {
  return role ? ROLE_HOME[role] : "/login";
}

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Administrator",
  FACULTY: "Faculty",
  STUDENT: "Student",
};
