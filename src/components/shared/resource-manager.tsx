"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, Loader2, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { useToast } from "@/hooks/use-toast";

export type FieldType = "text" | "email" | "password" | "number" | "select";
export type FieldOption = { value: string; label: string };
export type Field = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: FieldOption[];
  placeholder?: string;
  createOnly?: boolean;
  optionalOnEdit?: boolean;
  helpText?: string;
};

type Props<T> = {
  title: string;
  description?: string;
  resource: string;
  singular: string;
  rows: T[];
  columns: Column<T>[];
  fields: Field[];
  rowKey: (r: T) => string;
  rowName: (r: T) => string;
  toFormValues: (r: T) => Record<string, string>;
  searchValue?: (r: T) => string;
};

function emptyValues(fields: Field[]): Record<string, string> {
  return Object.fromEntries(fields.map((f) => [f.name, ""]));
}

async function callApi(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { ok: res.ok && json?.ok, json };
}

export function ResourceManager<T>({
  title,
  description,
  resource,
  singular,
  rows,
  columns,
  fields,
  rowKey,
  rowName,
  toFormValues,
  searchValue,
}: Props<T>) {
  const router = useRouter();
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<T | null>(null);
  const [values, setValues] = useState<Record<string, string>>(emptyValues(fields));
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<T | null>(null);
  const [deleting, setDeleting] = useState(false);

  function openCreate() {
    setEditing(null);
    setValues(emptyValues(fields));
    setFormError(null);
    setOpen(true);
  }

  function openEdit(row: T) {
    setEditing(row);
    setValues({ ...emptyValues(fields), ...toFormValues(row) });
    setFormError(null);
    setOpen(true);
  }

  function setValue(name: string, value: string) {
    setValues((v) => ({ ...v, [name]: value }));
  }

  function visibleFields() {
    return fields.filter((f) => !(f.createOnly && editing));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    for (const f of visibleFields()) {
      const required = f.required && !(editing && f.optionalOnEdit);
      if (required && !values[f.name]?.trim()) {
        setFormError("Please complete all required fields.");
        return;
      }
    }

    const payload: Record<string, unknown> = {};
    for (const f of visibleFields()) {
      const raw = values[f.name]?.trim() ?? "";
      if (editing && f.optionalOnEdit && raw === "") continue;
      if (raw === "" && !f.required) continue;
      payload[f.name] = f.type === "number" ? Number(raw) : raw;
    }

    setSubmitting(true);
    const url = editing
      ? `/api/admin/${resource}/${rowKey(editing)}`
      : `/api/admin/${resource}`;
    const { ok, json } = await callApi(url, editing ? "PATCH" : "POST", payload);
    setSubmitting(false);

    if (!ok) {
      const issue = json?.error?.details?.issues?.[0]?.message;
      toast(`Could not save ${singular.toLowerCase()}`, {
        description: issue ?? json?.error?.message ?? "Please try again.",
        variant: "destructive",
      });
      return;
    }

    toast(`${singular} ${editing ? "updated" : "created"}`, { variant: "success" });
    setOpen(false);
    router.refresh();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const { ok, json } = await callApi(
      `/api/admin/${resource}/${rowKey(deleteTarget)}`,
      "DELETE",
    );
    setDeleting(false);
    if (!ok) {
      toast(`Could not delete ${singular.toLowerCase()}`, {
        description: json?.error?.message ?? "Please try again.",
        variant: "destructive",
      });
      return;
    }
    toast(`${singular} deleted`, { variant: "success" });
    setDeleteTarget(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={title}
        description={description}
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add {singular.toLowerCase()}
          </Button>
        }
      />

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={rowKey}
        searchValue={searchValue}
        emptyTitle={`No ${title.toLowerCase()} yet`}
        emptyDescription={`Create your first ${singular.toLowerCase()} to get started.`}
        actions={(row) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Row actions">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => openEdit(row)}>
                <Pencil className="h-4 w-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => setDeleteTarget(row)}
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      {/* Create / edit dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit ${singular.toLowerCase()}` : `Add ${singular.toLowerCase()}`}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? `Update the details for this ${singular.toLowerCase()}.`
                : `Fill in the details to create a new ${singular.toLowerCase()}.`}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              {visibleFields().map((f) => (
                <div key={f.name} className="space-y-1.5">
                  <Label htmlFor={f.name}>
                    {f.label}
                    {editing && f.optionalOnEdit && (
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        (optional)
                      </span>
                    )}
                  </Label>
                  {f.type === "select" ? (
                    <Select
                      value={values[f.name] ?? ""}
                      onValueChange={(v) => setValue(f.name, v)}
                    >
                      <SelectTrigger id={f.name}>
                        <SelectValue placeholder={f.placeholder ?? "Select…"} />
                      </SelectTrigger>
                      <SelectContent>
                        {f.options?.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      id={f.name}
                      type={f.type}
                      placeholder={f.placeholder}
                      value={values[f.name] ?? ""}
                      onChange={(e) => setValue(f.name, e.target.value)}
                    />
                  )}
                  {f.helpText && (
                    <p className="text-xs text-muted-foreground">{f.helpText}</p>
                  )}
                </div>
              ))}
            </div>

            {formError && (
              <p className="text-sm text-destructive">{formError}</p>
            )}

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
                {editing ? "Save changes" : `Create ${singular.toLowerCase()}`}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete {singular.toLowerCase()}?</DialogTitle>
            <DialogDescription>
              {deleteTarget && (
                <>
                  This permanently removes{" "}
                  <span className="font-medium text-foreground">
                    {rowName(deleteTarget)}
                  </span>
                  . This action cannot be undone.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={deleting}
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
