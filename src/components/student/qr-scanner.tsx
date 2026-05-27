"use client";

import { useEffect, useRef, useState } from "react";
import type { Html5Qrcode } from "html5-qrcode";
import { CameraOff, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type Status = "starting" | "scanning" | "denied" | "unsupported" | "error";

const REGION_ID = "qr-reader-region";

export function QrScanner({
  onResult,
  paused = false,
}: {
  onResult: (text: string) => void;
  paused?: boolean;
}) {
  const [status, setStatus] = useState<Status>("starting");
  const [attempt, setAttempt] = useState(0);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  useEffect(() => {
    if (paused) return;
    let cancelled = false;
    handledRef.current = false;

    (async () => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices) {
        setStatus("unsupported");
        return;
      }
      try {
        setStatus("starting");
        const { Html5Qrcode } = await import("html5-qrcode");
        const instance = new Html5Qrcode(REGION_ID, false);
        scannerRef.current = instance;
        await instance.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (decoded) => {
            if (handledRef.current) return;
            handledRef.current = true;
            onResultRef.current(decoded);
          },
          () => {
            /* per-frame decode misses — ignore */
          },
        );
        if (!cancelled) setStatus("scanning");
      } catch (err) {
        if (cancelled) return;
        const name = (err as { name?: string })?.name ?? "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setStatus("denied");
        } else if (name === "NotFoundError" || name === "OverconstrainedError") {
          setStatus("unsupported");
        } else {
          setStatus("error");
        }
      }
    })();

    return () => {
      cancelled = true;
      const inst = scannerRef.current;
      scannerRef.current = null;
      if (inst) {
        inst
          .stop()
          .then(() => inst.clear())
          .catch(() => {});
      }
    };
  }, [attempt, paused]);

  return (
    <div className="space-y-3">
      <div className="relative mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-xl border border-border bg-slate-900">
        <div id={REGION_ID} className="h-full w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover" />

        {/* Scanning reticle */}
        {status === "scanning" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-44 w-44 rounded-lg border-2 border-white/80 shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]" />
          </div>
        )}

        {/* Overlays */}
        {(status === "starting" || status === "denied" || status === "unsupported" || status === "error") && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/90 px-6 text-center text-slate-100">
            {status === "starting" ? (
              <>
                <Loader2 className="h-6 w-6 animate-spin" />
                <p className="text-sm">Starting camera…</p>
              </>
            ) : (
              <>
                <CameraOff className="h-6 w-6" />
                <p className="text-sm font-medium">
                  {status === "denied"
                    ? "Camera access denied"
                    : status === "unsupported"
                      ? "No usable camera found"
                      : "Camera failed to start"}
                </p>
                <p className="text-xs text-slate-300">
                  {status === "denied"
                    ? "Allow camera access in your browser settings, then retry."
                    : "Check your device camera and try again."}
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-1"
                  onClick={() => setAttempt((a) => a + 1)}
                >
                  <RefreshCw className="h-4 w-4" />
                  Retry
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Point your camera at the QR projected by your faculty.
      </p>
    </div>
  );
}
