"use client";

import { ResourceManager, type Field } from "@/components/shared/resource-manager";
import type { Column } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";

export type CourseRow = {
  id: string;
  name: string;
  code: string;
  credits: number;
  departmentId: string;
  departmentLabel: string;
};

type Option = { value: string; label: string };

export function CoursesView({
  rows,
  departmentOptions,
}: {
  rows: CourseRow[];
  departmentOptions: Option[];
}) {
  const columns: Column<CourseRow>[] = [
    {
      key: "code",
      header: "Code",
      sortable: true,
      sortValue: (r) => r.code,
      render: (r) => <span className="font-medium text-foreground">{r.code}</span>,
    },
    { key: "name", header: "Course", sortable: true, sortValue: (r) => r.name, render: (r) => r.name },
    { key: "credits", header: "Credits", sortable: true, sortValue: (r) => r.credits, render: (r) => r.credits },
    {
      key: "department",
      header: "Department",
      sortable: true,
      sortValue: (r) => r.departmentLabel,
      render: (r) => <Badge variant="secondary">{r.departmentLabel}</Badge>,
    },
  ];

  const fields: Field[] = [
    { name: "name", label: "Course name", type: "text", required: true },
    { name: "code", label: "Course code", type: "text", required: true, placeholder: "CS204" },
    { name: "credits", label: "Credits", type: "number", required: true, placeholder: "3" },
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
    <ResourceManager<CourseRow>
      title="Courses"
      description="Manage the course catalogue per department."
      resource="courses"
      singular="Course"
      rows={rows}
      columns={columns}
      fields={fields}
      rowKey={(r) => r.id}
      rowName={(r) => `${r.code} — ${r.name}`}
      toFormValues={(r) => ({
        name: r.name,
        code: r.code,
        credits: String(r.credits),
        departmentId: r.departmentId,
      })}
      searchValue={(r) => `${r.code} ${r.name} ${r.departmentLabel}`}
    />
  );
}
