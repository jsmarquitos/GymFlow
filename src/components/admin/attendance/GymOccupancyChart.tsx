
"use client";

import * as React from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, ResponsiveContainer } from "recharts";
import type { CheckinLogEntry } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  type ChartConfig,
} from "@/components/ui/chart";
import { Loader2, Info, Check } from "lucide-react";
import { format, parseISO, getDay, getHours } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface GymOccupancyChartProps {
  logs: CheckinLogEntry[];
  isLoading: boolean;
  chartHeight?: string; 
  fetchLimit?: number; // To display in the info message
}

// Full week for mapping getDay() result
const daysOfWeekMap = [
  "Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado",
];

// Days to actually display in the chart
const businessDays = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"];


const chartConfig = {
  Lunes: { label: "Lunes", color: "hsl(var(--chart-1))" },
  Martes: { label: "Martes", color: "hsl(var(--chart-2))" },
  Miércoles: { label: "Miércoles", color: "hsl(var(--chart-3))" },
  Jueves: { label: "Jueves", color: "hsl(var(--chart-4))" },
  Viernes: { label: "Viernes", color: "hsl(var(--chart-5))" },
} satisfies ChartConfig;

// Custom Legend Component
interface CustomLegendProps {
  payload?: any[];
  hiddenDays?: Set<string>;
  onLegendClick?: (dataKey: string) => void;
}

const CustomLegendContent = ({ payload, hiddenDays, onLegendClick }: CustomLegendProps) => {
  if (!payload) return null;

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-3">
      {payload.map((entry, index) => {
        const dataKey = entry.dataKey;
        const isHidden = hiddenDays?.has(dataKey);

        return (
          <div
            key={`item-${index}`}
            onClick={() => onLegendClick?.(dataKey)}
            className={cn(
              "flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-100",
              isHidden && "opacity-50"
            )}
          >
            <div
              className="flex h-3.5 w-3.5 items-center justify-center rounded-sm border"
              style={{
                borderColor: entry.color,
                backgroundColor: isHidden ? "transparent" : entry.color,
              }}
            >
              {!isHidden && <Check className="h-2.5 w-2.5 text-white" />}
            </div>
            <span className="text-xs text-muted-foreground">{entry.value}</span>
          </div>
        );
      })}
    </div>
  );
};

export function GymOccupancyChart({ logs, isLoading, chartHeight = "300px", fetchLimit = 100 }: GymOccupancyChartProps) {
  const [hiddenDays, setHiddenDays] = React.useState<Set<string>>(new Set());

  const handleLegendClick = (dataKey: string) => {
    setHiddenDays(prev => {
      const newHidden = new Set(prev);
      if (newHidden.has(dataKey)) {
        newHidden.delete(dataKey);
      } else {
        newHidden.add(dataKey);
      }
      return newHidden;
    });
  };

  const chartData = React.useMemo(() => {
    const hourlyData: { [hour: string]: { [day: string]: number } } = {};
    const startHour = 6;
    const endHour = 22; // Last hour for check-ins is 22:00-22:59

    // Initialize data structure for business hours and days
    for (let i = startHour; i <= endHour; i++) {
      const hourStr = i.toString().padStart(2, "0") + ":00";
      hourlyData[hourStr] = {};
      businessDays.forEach(day => {
        hourlyData[hourStr][day] = 0;
      });
    }

    logs.forEach(log => {
      try {
        const date = parseISO(log.timestamp);
        const dayOfWeekIndex = getDay(date); // 0=Sun, 1=Mon, ..., 6=Sat
        const hour = getHours(date);
        
        // Filter out logs outside of business hours/days
        if (hour < startHour || hour > endHour || dayOfWeekIndex < 1 || dayOfWeekIndex > 5) {
            return;
        }
        
        const dayName = daysOfWeekMap[dayOfWeekIndex];
        const hourStr = hour.toString().padStart(2, "0") + ":00";

        if (hourlyData[hourStr] && dayName) {
          hourlyData[hourStr][dayName] = (hourlyData[hourStr][dayName] || 0) + 1;
        }
      } catch (e) {
        console.warn("Error parsing log timestamp for chart:", log.timestamp, e);
      }
    });
    
    return Object.entries(hourlyData).map(([hour, dayCounts]) => ({
      hour,
      ...dayCounts,
    })).sort((a,b) => parseInt(a.hour.substring(0,2)) - parseInt(b.hour.substring(0,2)));

  }, [logs]);

  if (isLoading) {
    return (
      <Card className="shadow-md">
        <CardHeader>
          {/* Title can be added by parent page if needed */}
        </CardHeader>
        <CardContent className="flex justify-center items-center" style={{ minHeight: chartHeight }}>
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }
  
  const hasData = chartData.some(hourData => 
    businessDays.some(day => (hourData[day as keyof typeof hourData] as number) > 0)
  );

  return (
    <Card className="shadow-md">
      <CardHeader>
        {/* Title and Description can be added by parent page */}
      </CardHeader>
      <CardContent>
        {hasData ? (
          <ChartContainer config={chartConfig} className="w-full" style={{ minHeight: chartHeight }}>
            <BarChart accessibilityLayer data={chartData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="hour"
                tickLine={false}
                tickMargin={10}
                axisLine={false}
                tickFormatter={(value) => value.substring(0, 5)}
              />
              <YAxis 
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tickMargin={10}
              />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent indicator="dashed" />}
              />
               <ChartLegend
                content={(props) => (
                  <CustomLegendContent
                    payload={props.payload}
                    hiddenDays={hiddenDays}
                    onLegendClick={handleLegendClick}
                  />
                )}
              />
              {businessDays.map((day) => (
                <Bar
                  key={day}
                  dataKey={day}
                  fill={chartConfig[day as keyof typeof chartConfig]?.color || "#8884d8"}
                  radius={4}
                  hide={hiddenDays.has(day)}
                />
              ))}
            </BarChart>
          </ChartContainer>
        ) : (
          <div className="flex flex-col justify-center items-center text-center" style={{ minHeight: chartHeight }}>
            <p className="text-xl text-muted-foreground">No hay suficientes datos de asistencia para generar el gráfico.</p>
            <p className="text-sm text-muted-foreground">Se necesitan más registros de check-in dentro del horario comercial.</p>
             <div className="flex items-center text-xs text-muted-foreground mt-2">
                <Info className="h-3 w-3 mr-1" />
                Basado en los {logs.length} registros más recientes (límite actual: {fetchLimit}).
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
