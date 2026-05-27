import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getServerSession } from "next-auth";
import type { Role } from "@prisma/client";
import { authOptions } from "@/lib/auth";

export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export type ApiSuccess<T> = { ok: true; data: T };
export type ApiFailure = {
  ok: false;
  error: { code: string; message: string; details?: unknown };
};

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json<ApiSuccess<T>>({ ok: true, data }, init);
}

export function fail(
  code: string,
  message: string,
  status = 400,
  details?: unknown,
) {
  return NextResponse.json<ApiFailure>(
    { ok: false, error: { code, message, details } },
    { status },
  );
}

/** Normalize thrown errors (Zod, AppError, Prisma unique, unknown). */
export function handleError(error: unknown) {
  if (error instanceof ZodError) {
    return fail("VALIDATION_ERROR", "Invalid request payload", 422, {
      issues: error.issues,
    });
  }
  if (error instanceof AppError) {
    return fail(error.code, error.message, error.status);
  }
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code: string }).code;
    if (code === "P2002") {
      return fail("DUPLICATE", "A record with these values already exists", 409);
    }
    if (code === "P2003") {
      return fail(
        "IN_USE",
        "Cannot delete: this record is still referenced by other data",
        409,
      );
    }
    if (code === "P2025") {
      return fail("NOT_FOUND", "Record not found", 404);
    }
  }
  console.error("[api-error]", error);
  return fail("INTERNAL_ERROR", "Something went wrong", 500);
}

/** Guard a route handler to specific roles. Throws AppError on failure. */
export async function requireApiRole(...roles: Role[]) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  }
  if (!roles.includes(session.user.role)) {
    throw new AppError("FORBIDDEN", "Insufficient permissions", 403);
  }
  return session.user;
}
