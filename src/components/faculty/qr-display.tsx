"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { motion } from "framer-motion";
import { WifiOff } from "lucide-react";
import { usePoll } from "@/hooks/use-poll";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type QrResponse = {
  token: string;
  code: string;
  windowIndex: number;
  issuedAt: number;
  expiresAt: number;
  ttlSeconds: number;
};

async function fetchQr(sessionId: string): Promise<QrResponse> {
  const res = await fetch(`/api/faculty/sessions/${sessionId}/qr`, {
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error?.message ?? "QR unavailable");
  }
  return json.data as QrResponse;
}

export function QrDisplay({ sessionId }: { sessionId: string }) {
  // Refetch every 30s; the visible countdown is driven by a local 250ms ticker,
  // and verification accepts the previous window's code as grace.
  const { data, error } = usePoll<QrResponse>(() => fetchQr(sessionId), 30000);
  const [img, setImg] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (!data?.token) return;
    let active = true;
    QRCode.toDataURL(data.token, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 320,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setImg(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [data?.token]);

  useEffect(() => {
    if (!data?.expiresAt) return;
    const tick = () =>
      setRemaining(Math.max(0, Math.ceil((data.expiresAt - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [data?.expiresAt]);

  const ttl = data?.ttlSeconds ?? 20;
  const progress = data ? Math.min(100, (remaining / ttl) * 100) : 0;

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle className="text-base">Scan to mark attendance</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && !data ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
            <WifiOff className="h-6 w-6" />
            <p>Unable to generate QR. Retrying…</p>
          </div>
        ) : (
          <>
            {/* Large rotating classroom code */}
            <div className="rounded-lg border border-border bg-secondary/40 p-4 text-center">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Classroom code
              </p>
              {data ? (
                <motion.p
                  key={data.code}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="mt-1 font-mono text-4xl font-bold tracking-[0.2em] text-primary sm:text-5xl sm:tracking-[0.3em]"
                >
                  {data.code}
                </motion.p>
              ) : (
                <Skeleton className="mx-auto mt-2 h-12 w-48" />
              )}
              <p className="mt-1 text-xs text-muted-foreground">
                Read this aloud / project it — students type it after scanning.
              </p>
            </div>

            {/* QR */}
            <div className="flex items-center justify-center">
              {img ? (
                <motion.img
                  key={data?.windowIndex}
                  initial={{ opacity: 0.4 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                  src={img}
                  alt="Attendance QR code"
                  className="h-56 w-56 max-w-full rounded-lg border border-border bg-white p-2 sm:h-64 sm:w-64"
                />
              ) : (
                <Skeleton className="h-56 w-56 rounded-lg sm:h-64 sm:w-64" />
              )}
            </div>

            {/* Rotation countdown */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Rotates automatically</span>
                <span className="tabular-nums">{remaining}s</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <motion.div
                  className="h-full rounded-full bg-primary"
                  animate={{ width: `${progress}%` }}
                  transition={{ ease: "linear", duration: 0.25 }}
                />
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
