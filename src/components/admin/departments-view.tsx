"use client";

import { ResourceManager, type Field } from "@/components/shared/resource-manager";
import type { Column } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";

export type DepartmentRow = {
  id: string;
  name: string;
  code: string;
  courses: number;
  sections: number;
  faculty: number;
};

export function DepartmentsView({ rows }: { rows: DepartmentRow[] }) {
  const columns: Column<DepartmentRow>[] = [
    {
      key: "code",
      header: "Code",
      sortable: true,
      sortValue: (r) => r.code,
      render: (r) => <Badge>{r.code}</Badge>,
    },
    {
      key: "name",
      header: "Department",
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => <span className="font-medium text-foreground">{r.name}</span>,
    },
    { key: "faculty", header: "Faculty", sortable: true, sortValue: (r) => r.faculty, render: (r) => r.faculty },
    { key: "courses", header: "Courses", sortable: true, sortValue: (r) => r.courses, render: (r) => r.courses },
    { key: "sections", header: "Sections", sortable: true, sortValue: (r) => r.sections, render: (r) => r.sections },
  ];

  const fields: Field[] = [
    { name: "name", label: "Department name", type: "text", required: true },
    { name: "code", label: "Code", type: "text", required: true, placeholder: "CSE" },
  ];

  return (
    <ResourceManager<DepartmentRow>
      title="Departments"
      description="Manage academic departments."
      resource="departments"
      singular="Department"
      rows={rows}
      columns={columns}
      fields={fields}
      rowKey={(r) => r.id}
      rowName={(r) => `${r.code} — ${r.name}`}
      toFormValues={(r) => ({ name: r.name, code: r.code })}
      searchValue={(r) => `${r.code} ${r.name}`}
    />
  );
}
