"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import {
  KeyRound,
  CheckCircle2,
  RotateCcw,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Clock,
  TimerOff,
  Ban,
  Info,
} from "lucide-react";
import { QrScanner } from "@/components/student/qr-scanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

type Step = "scan" | "code" | "result";

type ResultKind =
  | "success"
  | "late"
  | "already"
  | "expired"
  | "invalid"
  | "not_active"
  | "not_enrolled"
  | "replay"
  | "rate_limited"
  | "error";

const transition = { duration: 0.25, ease: "easeOut" } as const;

const RESULT_META: Record<
  ResultKind,
  { icon: LucideIcon; ring: string; title: string }
> = {
  success: { icon: CheckCircle2, ring: "bg-success/10 text-success", title: "Attendance recorded" },
  late: { icon: Clock, ring: "bg-warning/15 text-warning-foreground", title: "Marked present (late)" },
  already: { icon: Info, ring: "bg-primary/10 text-primary", title: "Already marked" },
  expired: { icon: TimerOff, ring: "bg-warning/15 text-warning-foreground", title: "QR code expired" },
  invalid: { icon: Ban, ring: "bg-destructive/10 text-destructive", title: "Invalid QR code" },
  not_active: { icon: Info, ring: "bg-secondary text-muted-foreground", title: "Session not active" },
  not_enrolled: { icon: Ban, ring: "bg-destructive/10 text-destructive", title: "Not enrolled" },
  replay: { icon: ShieldAlert, ring: "bg-destructive/10 text-destructive", title: "Replay blocked" },
  rate_limited: { icon: ShieldAlert, ring: "bg-warning/15 text-warning-foreground", title: "Too many attempts" },
  error: { icon: Ban, ring: "bg-destructive/10 text-destructive", title: "Something went wrong" },
};

function failureKind(code: string): ResultKind {
  switch (code) {
    case "QR_EXPIRED":
    case "CHALLENGE_EXPIRED":
      return "expired";
    case "REPLAY":
      return "replay";
    case "DUPLICATE":
      return "already";
    case "SESSION_NOT_ACTIVE":
      return "not_active";
    case "NOT_ENROLLED":
      return "not_enrolled";
    case "RATE_LIMITED":
      return "rate_limited";
    case "QR_INVALID":
    case "SESSION_NOT_FOUND":
      return "invalid";
    default:
      return "error";
  }
}

export function ScanFlow() {
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("scan");
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ResultKind>("success");
  const [resultMessage, setResultMessage] = useState("");

  function showResult(kind: ResultKind, message: string) {
    setResult(kind);
    setResultMessage(message);
    setStep("result");
  }

  // Countdown for the challenge window; expire locally so the student isn't
  // left typing into a dead token.
  useEffect(() => {
    if (step !== "code") return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(id);
          showResult("expired", "Verification window expired. Please scan again.");
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [step]);

  async function handleScan(text: string) {
    if (busy || step !== "scan") return;
    setBusy(true);
    try {
      const res = await fetch("/api/student/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: text }),
      });
      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.ok) {
        showResult(failureKind(json?.error?.code ?? ""), json?.error?.message ?? "Scan rejected.");
        return;
      }
      if (json.data.status === "ALREADY_MARKED") {
        showResult("already", json.data.message);
        return;
      }
      // Hold the challenge token; the inline code step opens immediately (no
      // navigation), and the QR's 20s TTL no longer constrains the flow.
      setChallengeToken(json.data.challengeSessionToken);
      setSecondsLeft(Number(json.data.expiresIn) || 120);
      setCode("");
      setCodeError(null);
      toast("QR verified", { variant: "success" });
      setStep("code");
    } catch {
      showResult("error", "Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    if (code.trim().length < 4) {
      setCodeError("Enter the classroom code.");
      return;
    }
    setBusy(true);
    setCodeError(null);
    try {
      const res = await fetch("/api/student/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeSessionToken: challengeToken, code: code.trim() }),
      });
      const json = await res.json().catch(() => null);

      if (res.ok && json?.ok) {
        showResult(json.data.attendanceStatus === "LATE" ? "late" : "success", json.data.message);
        return;
      }

      const apiCode = json?.error?.code ?? "";
      if (apiCode === "WRONG_CODE") {
        setCodeError(json?.error?.message ?? "Incorrect classroom code.");
        toast("Incorrect code", { variant: "destructive" });
        return;
      }
      showResult(failureKind(apiCode), json?.error?.message ?? "Verification failed.");
    } catch {
      showResult("error", "Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setStep("scan");
    setChallengeToken(null);
    setSecondsLeft(0);
    setCode("");
    setCodeError(null);
  }

  return (
    <Card>
      <CardContent className="p-4">
        <AnimatePresence mode="wait">
          {step === "scan" && (
            <motion.div
              key="scan"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={transition}
              className="space-y-3"
            >
              <QrScanner onResult={handleScan} paused={busy} />
              {busy && (
                <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying QR…
                </p>
              )}
            </motion.div>
          )}

          {step === "code" && (
            <motion.div
              key="code"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={transition}
              className="space-y-4"
            >
              <div className="flex flex-col items-center gap-1 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <KeyRound className="h-6 w-6" />
                </div>
                <p className="text-base font-semibold">Enter classroom code</p>
                <p className="max-w-xs text-sm text-muted-foreground">
                  Type the rotating code on screen to confirm you are in the room.
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  Time remaining: <span className="font-medium tabular-nums text-foreground">{secondsLeft}s</span>
                </p>
              </div>
              <form onSubmit={submitCode} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="code" className="sr-only">
                    Classroom code
                  </Label>
                  <Input
                    id="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value);
                      setCodeError(null);
                    }}
                    placeholder="000000"
                    aria-invalid={!!codeError}
                    className="h-14 text-center font-mono text-2xl tracking-[0.4em]"
                  />
                  {codeError && (
                    <p className="text-center text-sm text-destructive">{codeError}</p>
                  )}
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Confirm attendance
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={reset}
                  disabled={busy}
                >
                  <RotateCcw className="h-4 w-4" />
                  Rescan QR
                </Button>
              </form>
            </motion.div>
          )}

          {step === "result" && (
            <motion.div
              key="result"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={transition}
              className="flex flex-col items-center gap-2 py-6 text-center"
            >
              {(() => {
                const meta = RESULT_META[result];
                const Icon = meta.icon;
                return (
                  <div className={`flex h-14 w-14 items-center justify-center rounded-full ${meta.ring}`}>
                    <Icon className="h-7 w-7" />
                  </div>
                );
              })()}
              <p className="text-base font-semibold">{RESULT_META[result].title}</p>
              <p className="max-w-xs text-sm text-muted-foreground">{resultMessage}</p>

              {(result === "success" || result === "late") && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-success">
                  <ShieldCheck className="h-4 w-4" />
                  Verified by signed QR + live classroom code
                </p>
              )}

              <Button className="mt-2" variant="outline" onClick={reset}>
                <RotateCcw className="h-4 w-4" />
                {result === "success" || result === "late" || result === "already"
                  ? "Done"
                  : "Try again"}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
