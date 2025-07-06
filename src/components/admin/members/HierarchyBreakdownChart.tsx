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
  // The chart container will now fill its parent, and the ResponsiveContainer will adapt to it.
  // The parent container in the dialog provides the scroll behavior if needed.
  return (
    <ChartContainer 
      config={chartConfig} 
      className="w-full h-full min-h-[500px]" // Ensure a minimum height for visibility
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          accessibilityLayer
          data={data}
          layout="vertical"
          margin={{ top: 5, right: 30, left: 10, bottom: 5 }}
        >
          <CartesianGrid horizontal={false} />
          <YAxis
            dataKey="name"
            type="category"
            tickLine={false}
            tickMargin={5}
            axisLine={false}
            className="text-xs"
            width={80} 
            interval={0} 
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
            barSize={16} // Reduced bar size for compactness
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
