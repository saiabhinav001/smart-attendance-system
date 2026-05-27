"use client";

import { ResourceManager, type Field } from "@/components/shared/resource-manager";
import type { Column } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";

export type SectionRow = {
  id: string;
  name: string;
  code: string;
  year: number;
  semester: number;
  departmentId: string;
  departmentLabel: string;
  students: number;
};

type Option = { value: string; label: string };

export function SectionsView({
  rows,
  departmentOptions,
}: {
  rows: SectionRow[];
  departmentOptions: Option[];
}) {
  const columns: Column<SectionRow>[] = [
    {
      key: "code",
      header: "Code",
      sortable: true,
      sortValue: (r) => r.code,
      render: (r) => <span className="font-medium text-foreground">{r.code}</span>,
    },
    { key: "name", header: "Name", sortable: true, sortValue: (r) => r.name, render: (r) => r.name },
    {
      key: "department",
      header: "Department",
      sortable: true,
      sortValue: (r) => r.departmentLabel,
      render: (r) => <Badge variant="secondary">{r.departmentLabel}</Badge>,
    },
    { key: "year", header: "Year", sortable: true, sortValue: (r) => r.year, render: (r) => r.year },
    { key: "semester", header: "Sem", sortable: true, sortValue: (r) => r.semester, render: (r) => r.semester },
    { key: "students", header: "Students", sortable: true, sortValue: (r) => r.students, render: (r) => r.students },
  ];

  const fields: Field[] = [
    { name: "name", label: "Section name", type: "text", required: true, placeholder: "CSE 2nd Year - A" },
    { name: "code", label: "Code", type: "text", required: true, placeholder: "CSE-2A" },
    { name: "year", label: "Year", type: "number", required: true, placeholder: "2" },
    { name: "semester", label: "Semester", type: "number", required: true, placeholder: "3" },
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
    <ResourceManager<SectionRow>
      title="Sections"
      description="Manage class sections and their cohorts."
      resource="sections"
      singular="Section"
      rows={rows}
      columns={columns}
      fields={fields}
      rowKey={(r) => r.id}
      rowName={(r) => `${r.code} — ${r.name}`}
      toFormValues={(r) => ({
        name: r.name,
        code: r.code,
        year: String(r.year),
        semester: String(r.semester),
        departmentId: r.departmentId,
      })}
      searchValue={(r) => `${r.code} ${r.name} ${r.departmentLabel}`}
    />
  );
}
