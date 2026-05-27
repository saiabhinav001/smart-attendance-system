"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type AttendancePoint = { label: string; present: number; late: number };

export function AttendanceChart({
  title,
  data,
}: {
  title: string;
  data: AttendancePoint[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214 32% 91%)" vertical={false} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                fontSize={12}
                stroke="hsl(215 16% 47%)"
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                fontSize={12}
                stroke="hsl(215 16% 47%)"
                allowDecimals={false}
              />
              <Tooltip
                cursor={{ fill: "hsl(210 40% 96%)" }}
                contentStyle={{
                  borderRadius: 8,
                  border: "1px solid hsl(214 32% 91%)",
                  fontSize: 12,
                  boxShadow: "0 4px 12px -2px rgb(15 23 42 / 0.1)",
                }}
              />
              <Bar
                dataKey="present"
                name="Present"
                stackId="a"
                fill="hsl(222 71% 35%)"
                radius={[0, 0, 0, 0]}
              />
              <Bar
                dataKey="late"
                name="Late"
                stackId="a"
                fill="hsl(152 56% 38%)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
