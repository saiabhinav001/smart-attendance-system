"use client";

import { useState } from "react";
import { format } from "date-fns";
import { CalendarX } from "lucide-react";
import type { HistoryItem } from "@/lib/student";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/states";
import { cn } from "@/lib/utils";

const FILTERS = ["ALL", "PRESENT", "LATE"] as const;
type Filter = (typeof FILTERS)[number];

function label(f: Filter) {
  return f === "ALL" ? "All" : f.charAt(0) + f.slice(1).toLowerCase();
}

export function HistoryList({ items }: { items: HistoryItem[] }) {
  const [filter, setFilter] = useState<Filter>("ALL");
  const filtered = filter === "ALL" ? items : items.filter((i) => i.status === filter);

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              filter === f
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground hover:bg-secondary",
            )}
          >
            {label(f)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={CalendarX}
          title="No records"
          description="Your attendance history will appear here once classes are recorded."
        />
      ) : (
        <ul className="space-y-2">
          {filtered.map((i) => (
            <li
              key={i.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card p-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">
                  {i.courseCode} · {i.courseName}
                </p>
                <p className="truncate text-xs text-muted-foreground">{i.sessionTitle}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {format(new Date(i.markedAt), "EEE, MMM d · HH:mm")}
                </p>
              </div>
              <Badge variant={i.status === "LATE" ? "warning" : i.status === "ABSENT" ? "destructive" : "success"}>
                {i.status}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
