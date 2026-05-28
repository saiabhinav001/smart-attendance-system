import { z } from "zod";

const envSchema = z.object({
  // Pooled connection (runtime). DIRECT_URL is consumed by the Prisma CLI for
  // migrations and is optional at app runtime.
  DATABASE_URL: z.string().url(),
  DIRECT_URL: z.string().url().optional(),
  NEXTAUTH_SECRET: z.string().min(16),
  NEXTAUTH_URL: z.string().url(),
  QR_JWT_SECRET: z.string().min(16),
  QR_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(20),
  // Lifetime of the post-scan challenge token (time the student has to type the
  // classroom code after a successful QR scan). Decoupled from the 20s QR TTL.
  SCAN_SESSION_TTL_SECONDS: z.coerce.number().int().positive().default(120),
  CHALLENGE_CODE_LENGTH: z.coerce.number().int().min(4).max(10).default(6),
  CHALLENGE_TTL_SECONDS: z.coerce.number().int().positive().default(120),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
  RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().positive().default(60),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

/**
 * Validate process.env once at module load so misconfiguration fails fast
 * rather than at the first request.
 */
function loadEnv() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return parsed.data;
}

export const env = loadEnv();
export type Env = z.infer<typeof envSchema>;
