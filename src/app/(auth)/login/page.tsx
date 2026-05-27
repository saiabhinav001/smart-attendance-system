"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn, getSession } from "next-auth/react";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  QrCode,
  Fingerprint,
  Loader2,
  AlertCircle,
  GraduationCap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { roleHome } from "@/lib/roles";
import { cn } from "@/lib/utils";

const DEMO_ACCOUNTS = [
  { label: "Admin", email: "admin@campus.edu" },
  { label: "Faculty", email: "turing@campus.edu" },
  { label: "Student", email: "23cse001@campus.edu" },
] as const;

const HIGHLIGHTS = [
  { icon: QrCode, title: "Rotating signed QR", desc: "JWT codes refresh every 20 seconds." },
  { icon: ShieldCheck, title: "Challenge-response", desc: "Live in-room code resists proxy scans." },
  { icon: Fingerprint, title: "Replay protected", desc: "Nonce + one-record-per-session integrity." },
] as const;

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });
      if (!res || res.error) {
        setError("Invalid email or password. Please try again.");
        return;
      }
      const session = await getSession();
      router.push(roleHome(session?.user?.role));
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword("Password123!");
    setError(null);
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between bg-primary p-8 text-primary-foreground lg:flex">
        <div className="flex items-center gap-2 text-base font-semibold">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-foreground/10 ring-1 ring-primary-foreground/20">
            <GraduationCap className="h-5 w-5" />
          </div>
          Smart Attendance
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="max-w-md space-y-3"
        >
          <h1 className="text-3xl font-semibold leading-tight tracking-tight">
            Secure, proxy-resistant attendance for modern campuses.
          </h1>
          <p className="text-sm text-primary-foreground/70">
            Multi-factor validation combining rotating QR tokens, live
            challenge codes and full audit logging.
          </p>
          <div className="space-y-2 pt-2">
            {HIGHLIGHTS.map((h) => (
              <div key={h.title} className="flex items-start gap-2">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary-foreground/10">
                  <h.icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium">{h.title}</p>
                  <p className="text-xs text-primary-foreground/60">{h.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        <p className="text-xs text-primary-foreground/50">
          © {new Date().getFullYear()} Smart Attendance · For authorized
          institutional use only.
        </p>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center bg-background p-4 sm:p-8">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="w-full max-w-sm space-y-6"
        >
          <div className="space-y-1.5 text-center lg:hidden">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <GraduationCap className="h-5 w-5" />
            </div>
            <p className="text-base font-semibold">Smart Attendance</p>
          </div>

          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight">Sign in</h2>
            <p className="text-sm text-muted-foreground">
              Enter your institutional credentials to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@campus.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <div className="space-y-2">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-background px-2 text-muted-foreground">
                  Demo accounts
                </span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((d) => (
                <button
                  key={d.label}
                  type="button"
                  onClick={() => fillDemo(d.email)}
                  disabled={loading}
                  className={cn(
                    "rounded-md border border-border bg-card px-2 py-2 text-xs font-medium text-foreground shadow-soft transition-colors hover:bg-secondary disabled:opacity-50",
                  )}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <p className="text-center text-xs text-muted-foreground">
              Password for all demo accounts:{" "}
              <span className="font-medium text-foreground">Password123!</span>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
