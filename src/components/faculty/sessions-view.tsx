"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Plus, Loader2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { useToast } from "@/hooks/use-toast";

export type SessionRow = {
  id: string;
  title: string;
  courseLabel: string;
  sectionLabel: string;
  status: "SCHEDULED" | "ACTIVE" | "CLOSED";
  records: number;
  createdAt: string;
};

type Option = { value: string; label: string };

const STATUS_VARIANT: Record<SessionRow["status"], BadgeProps["variant"]> = {
  SCHEDULED: "secondary",
  ACTIVE: "success",
  CLOSED: "outline",
};

export function SessionsView({
  rows,
  courseOptions,
  sectionOptions,
}: {
  rows: SessionRow[];
  courseOptions: Option[];
  sectionOptions: Option[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function createSession(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !courseId || !sectionId) {
      toast("Complete all fields", { variant: "destructive" });
      return;
    }
    setSubmitting(true);
    const res = await fetch("/api/faculty/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim(), courseId, sectionId }),
    });
    const json = await res.json().catch(() => null);
    setSubmitting(false);

    if (!res.ok || !json?.ok) {
      toast("Could not create session", {
        description: json?.error?.message ?? "Please try again.",
        variant: "destructive",
      });
      return;
    }
    toast("Session created", { variant: "success" });
    setOpen(false);
    setTitle("");
    setCourseId("");
    setSectionId("");
    router.push(`/faculty/sessions/${json.data.id}`);
  }

  const columns: Column<SessionRow>[] = [
    {
      key: "title",
      header: "Session",
      sortable: true,
      sortValue: (r) => r.title,
      render: (r) => (
        <div>
          <p className="font-medium text-foreground">{r.title}</p>
          <p className="text-xs text-muted-foreground">{r.courseLabel}</p>
        </div>
      ),
    },
    {
      key: "section",
      header: "Section",
      sortable: true,
      sortValue: (r) => r.sectionLabel,
      render: (r) => <Badge variant="secondary">{r.sectionLabel}</Badge>,
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => <Badge variant={STATUS_VARIANT[r.status]}>{r.status}</Badge>,
    },
    { key: "records", header: "Marked", sortable: true, sortValue: (r) => r.records, render: (r) => r.records },
    {
      key: "createdAt",
      header: "Created",
      sortable: true,
      sortValue: (r) => r.createdAt,
      render: (r) => (
        <span className="whitespace-nowrap text-muted-foreground">
          {format(new Date(r.createdAt), "MMM d, HH:mm")}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Sessions"
        description="Create attendance sessions and open the live QR."
        action={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            Create session
          </Button>
        }
      />

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        searchValue={(r) => `${r.title} ${r.courseLabel} ${r.sectionLabel} ${r.status}`}
        searchPlaceholder="Search sessions…"
        emptyTitle="No sessions yet"
        emptyDescription="Create your first attendance session to begin."
        actions={(r) => (
          <Button asChild variant="ghost" size="sm">
            <Link href={`/faculty/sessions/${r.id}`}>
              Open
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        )}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create session</DialogTitle>
            <DialogDescription>
              Choose the course and section for this attendance session.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={createSession} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="title">Session title</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Lecture 7 — Indexing"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="course">Course</Label>
                <Select value={courseId} onValueChange={setCourseId}>
                  <SelectTrigger id="course">
                    <SelectValue placeholder="Select course" />
                  </SelectTrigger>
                  <SelectContent>
                    {courseOptions.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="section">Section</Label>
                <Select value={sectionId} onValueChange={setSectionId}>
                  <SelectTrigger id="section">
                    <SelectValue placeholder="Select section" />
                  </SelectTrigger>
                  <SelectContent>
                    {sectionOptions.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Create session
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
