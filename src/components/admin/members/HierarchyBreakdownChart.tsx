
"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis, ResponsiveContainer } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

interface BreakdownChartData {
  name: string;
  count: number;
}

interface HierarchyBreakdownChartProps {
  data: BreakdownChartData[];
}

const chartConfig = {
  count: {
    label: "Miembros",
    color: "hsl(var(--chart-1))",
  },
} satisfies ChartConfig;

export function HierarchyBreakdownChart({ data }: HierarchyBreakdownChartProps) {
  // Calculate dynamic height to prevent overflow.
  // Use a base height for margins and add space for each bar.
  // Set a minimum height to ensure it looks good even with few bars.
  const chartHeight = Math.max(200, data.length * 30 + 50);

  return (
    <ChartContainer 
      config={chartConfig} 
      className="w-full"
      style={{ height: `${chartHeight}px` }} // Apply dynamic height
    >
      <ResponsiveContainer>
        <BarChart
          accessibilityLayer
          data={data}
          layout="vertical"
          margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
        >
          <CartesianGrid horizontal={false} />
          <YAxis
            dataKey="name"
            type="category"
            tickLine={false}
            tickMargin={10}
            axisLine={false}
            className="text-xs"
            width={100} 
            interval={0} // Ensure all labels are visible
          />
          <XAxis dataKey="count" type="number" hide />
          <ChartTooltip
            cursor={false}
            content={<ChartTooltipContent indicator="dot" />}
          />
          <Bar
            dataKey="count"
            layout="vertical"
            fill="var(--color-count)"
            radius={4}
            barSize={18} // Explicitly set bar size for consistency
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
