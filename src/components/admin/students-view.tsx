"use client";

import { ResourceManager, type Field } from "@/components/shared/resource-manager";
import type { Column } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";

export type StudentRow = {
  id: string;
  name: string;
  email: string;
  rollNumber: string;
  sectionId: string;
  sectionLabel: string;
  active: boolean;
};

type Option = { value: string; label: string };

export function StudentsView({
  rows,
  sectionOptions,
}: {
  rows: StudentRow[];
  sectionOptions: Option[];
}) {
  const columns: Column<StudentRow>[] = [
    {
      key: "rollNumber",
      header: "Roll no.",
      sortable: true,
      sortValue: (r) => r.rollNumber,
      render: (r) => <span className="font-medium text-foreground">{r.rollNumber}</span>,
    },
    {
      key: "name",
      header: "Student",
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => (
        <div>
          <p className="font-medium text-foreground">{r.name}</p>
          <p className="text-xs text-muted-foreground">{r.email}</p>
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
      render: (r) => (
        <Badge variant={r.active ? "success" : "outline"}>
          {r.active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
  ];

  const fields: Field[] = [
    { name: "name", label: "Full name", type: "text", required: true },
    { name: "email", label: "Email", type: "email", required: true, createOnly: true },
    {
      name: "password",
      label: "Password",
      type: "password",
      required: true,
      optionalOnEdit: true,
      helpText: "Minimum 6 characters.",
    },
    { name: "rollNumber", label: "Roll number", type: "text", required: true },
    {
      name: "sectionId",
      label: "Section",
      type: "select",
      required: true,
      placeholder: "Select section",
      options: sectionOptions,
    },
  ];

  return (
    <ResourceManager<StudentRow>
      title="Students"
      description="Manage enrolled students and their section assignments."
      resource="students"
      singular="Student"
      rows={rows}
      columns={columns}
      fields={fields}
      rowKey={(r) => r.id}
      rowName={(r) => `${r.name} (${r.rollNumber})`}
      toFormValues={(r) => ({ name: r.name, rollNumber: r.rollNumber, sectionId: r.sectionId })}
      searchValue={(r) => `${r.name} ${r.email} ${r.rollNumber} ${r.sectionLabel}`}
    />
  );
}
