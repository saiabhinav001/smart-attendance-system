"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export function AttendanceRing({
  value,
  size = 168,
}: {
  value: number;
  size?: number;
}) {
  const stroke = 12;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  const offset = circumference * (1 - pct / 100);

  const tone =
    pct >= 75 ? "text-success" : pct >= 50 ? "text-warning-foreground" : "text-destructive";
  const ringColor =
    pct >= 75 ? "hsl(152 56% 38%)" : pct >= 50 ? "hsl(38 92% 50%)" : "hsl(0 72% 45%)";

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="hsl(214 32% 91%)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={ringColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn("text-4xl font-bold tabular-nums", tone)}>
          {pct.toFixed(0)}%
        </span>
        <span className="text-xs text-muted-foreground">Attendance</span>
      </div>
    </div>
  );
}
