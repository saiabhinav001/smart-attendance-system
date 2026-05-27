"use client";

import { ResourceManager, type Field } from "@/components/shared/resource-manager";
import type { Column } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";

export type FacultyRow = {
  id: string;
  name: string;
  email: string;
  employeeId: string;
  departmentId: string;
  departmentLabel: string;
  active: boolean;
};

type Option = { value: string; label: string };

export function FacultyView({
  rows,
  departmentOptions,
}: {
  rows: FacultyRow[];
  departmentOptions: Option[];
}) {
  const columns: Column<FacultyRow>[] = [
    {
      key: "employeeId",
      header: "Emp. ID",
      sortable: true,
      sortValue: (r) => r.employeeId,
      render: (r) => <span className="font-medium text-foreground">{r.employeeId}</span>,
    },
    {
      key: "name",
      header: "Faculty",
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
      key: "department",
      header: "Department",
      sortable: true,
      sortValue: (r) => r.departmentLabel,
      render: (r) => <Badge variant="secondary">{r.departmentLabel}</Badge>,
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
    { name: "employeeId", label: "Employee ID", type: "text", required: true },
    {
      name: "departmentId",
      label: "Department",
      type: "select",
      required: true,
      placeholder: "Select department",
      options: departmentOptions,
    },
  ];

  return (
    <ResourceManager<FacultyRow>
      title="Faculty"
      description="Manage teaching staff and department assignments."
      resource="faculty"
      singular="Faculty"
      rows={rows}
      columns={columns}
      fields={fields}
      rowKey={(r) => r.id}
      rowName={(r) => `${r.name} (${r.employeeId})`}
      toFormValues={(r) => ({
        name: r.name,
        employeeId: r.employeeId,
        departmentId: r.departmentId,
      })}
      searchValue={(r) => `${r.name} ${r.email} ${r.employeeId} ${r.departmentLabel}`}
    />
  );
}
