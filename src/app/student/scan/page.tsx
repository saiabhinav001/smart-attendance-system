import { Role } from "@prisma/client";
import { ShieldCheck } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { ScanFlow } from "@/components/student/scan-flow";

export const dynamic = "force-dynamic";

export default async function StudentScanPage() {
  await requireRole(Role.STUDENT);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Mark attendance</h1>
        <p className="text-sm text-muted-foreground">
          Scan the live QR, then enter the rotating classroom code.
        </p>
      </div>

      <ScanFlow />

      <div className="flex items-start gap-2 rounded-lg border border-border bg-secondary/30 p-3 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          Multi-factor attendance verification combines rotating signed QR
          tokens with a live classroom code for proxy-resistant validation.
        </p>
      </div>
    </div>
  );
}
