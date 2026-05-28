import { z } from "zod";

// ─── Auth ─────────────────────────────────────────────────────────────────
export const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});
export type LoginInput = z.infer<typeof loginSchema>;

const email = z.string().email("Enter a valid email address");
const password = z.string().min(6, "Password must be at least 6 characters");
const name = z.string().min(2, "Name is too short").max(120);
const cuid = z.string().min(1, "Required");

// ─── Students ───────────────────────────────────────────────────────────────
export const studentCreateSchema = z.object({
  name,
  email,
  password,
  rollNumber: z.string().min(2, "Roll number is required").max(40),
  sectionId: cuid,
});
export const studentUpdateSchema = z.object({
  name: name.optional(),
  rollNumber: z.string().min(2).max(40).optional(),
  sectionId: cuid.optional(),
  password: password.optional(),
  isActive: z.boolean().optional(),
});

// ─── Faculty ─────────────────────────────────────────────────────────────────
export const facultyCreateSchema = z.object({
  name,
  email,
  password,
  employeeId: z.string().min(2, "Employee ID is required").max(40),
  departmentId: cuid,
});
export const facultyUpdateSchema = z.object({
  name: name.optional(),
  employeeId: z.string().min(2).max(40).optional(),
  departmentId: cuid.optional(),
  password: password.optional(),
  isActive: z.boolean().optional(),
});

// ─── Departments ──────────────────────────────────────────────────────────────
export const departmentCreateSchema = z.object({
  name: z.string().min(2, "Name is required").max(120),
  code: z.string().min(2, "Code is required").max(12).toUpperCase(),
});
export const departmentUpdateSchema = departmentCreateSchema.partial();

// ─── Courses ─────────────────────────────────────────────────────────────────
export const courseCreateSchema = z.object({
  name: z.string().min(2, "Name is required").max(160),
  code: z.string().min(2, "Code is required").max(16).toUpperCase(),
  credits: z.coerce.number().int().min(1).max(8),
  departmentId: cuid,
});
export const courseUpdateSchema = courseCreateSchema.partial();

// ─── Sections ────────────────────────────────────────────────────────────────
export const sectionCreateSchema = z.object({
  name: z.string().min(2, "Name is required").max(120),
  code: z.string().min(2, "Code is required").max(16).toUpperCase(),
  year: z.coerce.number().int().min(1).max(6),
  semester: z.coerce.number().int().min(1).max(12),
  departmentId: cuid,
});
export const sectionUpdateSchema = sectionCreateSchema.partial();

// ─── Attendance sessions (faculty) ──────────────────────────────────────────
export const sessionCreateSchema = z.object({
  title: z.string().min(2, "Title is required").max(160),
  courseId: cuid,
  sectionId: cuid,
});

export const sessionStatusSchema = z.object({
  status: z.enum(["ACTIVE", "CLOSED"]),
});

// ─── Student scan / verify (Phase 6 scaffolding, logic in Phase 7) ──────────
export const scanSchema = z.object({
  token: z.string().min(10, "Invalid QR payload"),
});

export const verifySchema = z.object({
  challengeSessionToken: z.string().min(10, "Missing verification token"),
  code: z.string().min(4, "Enter the classroom code").max(10),
});
