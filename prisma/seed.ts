/**
 * Database seed — demo data for the Smart Attendance Management System.
 *
 * Demo credentials (all accounts share the same password):
 *   password: Password123!
 *   admin:    admin@campus.edu
 *   faculty:  turing@campus.edu | hopper@campus.edu | shannon@campus.edu
 *   student:  see console output after seeding (e.g. 23cse001@campus.edu)
 */
import { PrismaClient, Role, SessionStatus, AttendanceStatus, AuditAction } from "@prisma/client";
import { hash } from "bcryptjs";
import { createHmac, randomBytes } from "node:crypto";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "Password123!";

/** Deterministic 0..1 pseudo-random so seeded analytics look the same each run. */
function rand(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

/** Mirror of the production rotating-code derivation used by lib/qr.ts. */
function deriveCode(codeSecret: string, sessionId: string, windowIndex: number): string {
  const digest = createHmac("sha256", codeSecret)
    .update(`${sessionId}:${windowIndex}`)
    .digest("hex");
  const num = parseInt(digest.slice(0, 8), 16) % 1_000_000;
  return num.toString().padStart(6, "0");
}

function daysAgo(days: number, hour = 10): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

async function main() {
  console.log("Resetting database…");
  // Delete in dependency order.
  await prisma.attendanceRecord.deleteMany();
  await prisma.challengeWindow.deleteMany();
  await prisma.attendanceSession.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.student.deleteMany();
  await prisma.faculty.deleteMany();
  await prisma.course.deleteMany();
  await prisma.section.deleteMany();
  await prisma.department.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await hash(DEMO_PASSWORD, 10);

  // ─── Admin ────────────────────────────────────────────────────────────────
  const admin = await prisma.user.create({
    data: {
      email: "admin@campus.edu",
      name: "System Administrator",
      role: Role.ADMIN,
      passwordHash,
    },
  });

  // ─── Departments ─────────────────────────────────────────────────────────
  const cse = await prisma.department.create({
    data: { name: "Computer Science & Engineering", code: "CSE" },
  });
  const ece = await prisma.department.create({
    data: { name: "Electronics & Communication", code: "ECE" },
  });

  // ─── Sections ──────────────────────────────────────────────────────────────
  const secCseA = await prisma.section.create({
    data: { name: "CSE 2nd Year - A", code: "CSE-2A", year: 2, semester: 3, departmentId: cse.id },
  });
  const secCseB = await prisma.section.create({
    data: { name: "CSE 2nd Year - B", code: "CSE-2B", year: 2, semester: 3, departmentId: cse.id },
  });
  const secEceA = await prisma.section.create({
    data: { name: "ECE 2nd Year - A", code: "ECE-2A", year: 2, semester: 3, departmentId: ece.id },
  });

  // ─── Courses ────────────────────────────────────────────────────────────────
  const courses = await Promise.all([
    prisma.course.create({ data: { name: "Data Structures & Algorithms", code: "CS201", credits: 4, departmentId: cse.id } }),
    prisma.course.create({ data: { name: "Operating Systems", code: "CS202", credits: 3, departmentId: cse.id } }),
    prisma.course.create({ data: { name: "Database Management Systems", code: "CS203", credits: 3, departmentId: cse.id } }),
    prisma.course.create({ data: { name: "Digital Electronics", code: "EC201", credits: 4, departmentId: ece.id } }),
  ]);
  const [dsa, os, dbms, de] = courses;

  // ─── Faculty ────────────────────────────────────────────────────────────────
  async function makeFaculty(name: string, email: string, employeeId: string, departmentId: string) {
    const user = await prisma.user.create({
      data: { email, name, role: Role.FACULTY, passwordHash },
    });
    return prisma.faculty.create({
      data: { userId: user.id, employeeId, departmentId },
    });
  }
  const turing = await makeFaculty("Dr. Alan Turing", "turing@campus.edu", "FAC-1001", cse.id);
  const hopper = await makeFaculty("Dr. Grace Hopper", "hopper@campus.edu", "FAC-1002", cse.id);
  const shannon = await makeFaculty("Dr. Claude Shannon", "shannon@campus.edu", "FAC-2001", ece.id);

  // ─── Students ────────────────────────────────────────────────────────────────
  const firstNames = ["Aarav", "Diya", "Vihaan", "Ananya", "Arjun", "Saanvi", "Reyansh", "Aadhya", "Kabir", "Ishita", "Vivaan", "Myra", "Aryan", "Anika", "Krishna", "Navya", "Rohan", "Tara"];
  const sections = [secCseA, secCseB, secEceA];
  type SeededStudent = { id: string; sectionId: string };
  const studentsBySection: Record<string, SeededStudent[]> = { [secCseA.id]: [], [secCseB.id]: [], [secEceA.id]: [] };
  const createdLogins: string[] = [];

  let counter = 0;
  for (const section of sections) {
    const prefix = section.code === "CSE-2A" ? "23CSE0" : section.code === "CSE-2B" ? "23CSE1" : "23ECE0";
    const count = section.code === "ECE-2A" ? 5 : 6;
    for (let i = 1; i <= count; i++) {
      const name = firstNames[counter % firstNames.length];
      const roll = `${prefix}${String(i).padStart(2, "0")}`;
      const email = `${roll.toLowerCase()}@campus.edu`;
      const user = await prisma.user.create({
        data: { email, name: `${name} ${section.code.replace("-", "")}`, role: Role.STUDENT, passwordHash },
      });
      const student = await prisma.student.create({
        data: { userId: user.id, rollNumber: roll, sectionId: section.id },
      });
      studentsBySection[section.id].push({ id: student.id, sectionId: section.id });
      if (createdLogins.length < 3) createdLogins.push(email);
      counter++;
    }
  }

  // ─── Historical sessions + records (drives analytics) ───────────────────────
  const plan: Array<{ course: typeof dsa; section: typeof secCseA; faculty: typeof turing }> = [
    { course: dsa, section: secCseA, faculty: turing },
    { course: os, section: secCseA, faculty: hopper },
    { course: dbms, section: secCseB, faculty: hopper },
    { course: de, section: secEceA, faculty: shannon },
  ];

  let sessionSeed = 1;
  for (const { course, section, faculty } of plan) {
    const roster = studentsBySection[section.id];
    for (let week = 0; week < 6; week++) {
      const start = daysAgo(7 * (6 - week), 10);
      const end = new Date(start.getTime() + 50 * 60 * 1000);
      const codeSecret = randomBytes(24).toString("hex");
      const challengeSeed = randomBytes(12).toString("hex");

      const session = await prisma.attendanceSession.create({
        data: {
          title: `${course.code} — Lecture ${week + 1}`,
          status: SessionStatus.CLOSED,
          courseId: course.id,
          sectionId: section.id,
          facultyId: faculty.id,
          challengeSeed,
          codeSecret,
          startedAt: start,
          endedAt: end,
          createdAt: start,
        },
      });

      const window = await prisma.challengeWindow.create({
        data: {
          sessionId: session.id,
          windowIndex: 0,
          nonce: randomBytes(16).toString("hex"),
          code: deriveCode(codeSecret, session.id, 0),
          issuedAt: start,
          expiresAt: new Date(start.getTime() + 20 * 1000),
        },
      });

      for (let s = 0; s < roster.length; s++) {
        const r = rand(sessionSeed * 31 + s * 7 + week);
        if (r < 0.12) continue; // ~12% absent -> realistic <100% attendance
        const status = r > 0.9 ? AttendanceStatus.LATE : AttendanceStatus.PRESENT;
        await prisma.attendanceRecord.create({
          data: {
            sessionId: session.id,
            studentId: roster[s].id,
            challengeWindowId: window.id,
            status,
            nonce: window.nonce,
            markedAt: new Date(start.getTime() + (5 + s) * 60 * 1000),
          },
        });
      }
      sessionSeed++;
    }
  }

  // ─── Audit log samples ──────────────────────────────────────────────────────
  await prisma.auditLog.createMany({
    data: [
      { action: AuditAction.LOGIN, actorId: admin.id, actorRole: Role.ADMIN, entity: "User", entityId: admin.id, ipAddress: "10.0.0.5" },
      { action: AuditAction.USER_CREATED, actorId: admin.id, actorRole: Role.ADMIN, entity: "Student", metadata: { count: counter } },
      { action: AuditAction.SESSION_CREATED, actorId: null, actorRole: Role.FACULTY, entity: "AttendanceSession", metadata: { course: "CS201" } },
      { action: AuditAction.REPLAY_BLOCKED, actorRole: Role.STUDENT, entity: "AttendanceSession", metadata: { reason: "stale nonce" }, ipAddress: "172.16.4.21" },
      { action: AuditAction.CHALLENGE_FAILED, actorRole: Role.STUDENT, entity: "AttendanceSession", metadata: { reason: "wrong classroom code" }, ipAddress: "172.16.4.88" },
      { action: AuditAction.RATE_LIMITED, actorRole: Role.STUDENT, entity: "Scan", metadata: { attempts: 6 }, ipAddress: "172.16.4.88" },
    ],
  });

  console.log("\nSeed complete.");
  console.log("─────────────────────────────────────────────");
  console.log(`Password for ALL accounts: ${DEMO_PASSWORD}`);
  console.log("Admin:    admin@campus.edu");
  console.log("Faculty:  turing@campus.edu | hopper@campus.edu | shannon@campus.edu");
  console.log(`Students: ${createdLogins.join(" | ")} … (+${counter - createdLogins.length} more)`);
  console.log("─────────────────────────────────────────────");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
