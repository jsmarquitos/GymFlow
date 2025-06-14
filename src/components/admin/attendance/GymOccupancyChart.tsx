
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
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Loader2, Info } from "lucide-react";
import { format, parseISO, getDay, getHours } from "date-fns";
import { es } from "date-fns/locale";

interface GymOccupancyChartProps {
  logs: CheckinLogEntry[];
  isLoading: boolean;
}

const daysOfWeek = [
  "Domingo", // 0
  "Lunes",   // 1
  "Martes",  // 2
  "Miércoles",// 3
  "Jueves",  // 4
  "Viernes", // 5
  "Sábado",  // 6
];

const chartConfig = {
  Lunes: { label: "Lunes", color: "hsl(var(--chart-1))" },
  Martes: { label: "Martes", color: "hsl(var(--chart-2))" },
  Miércoles: { label: "Miércoles", color: "hsl(var(--chart-3))" },
  Jueves: { label: "Jueves", color: "hsl(var(--chart-4))" },
  Viernes: { label: "Viernes", color: "hsl(var(--chart-5))" },
  Sábado: { label: "Sábado", color: "hsl(var(--color-orange, 24 9.8% 70%))" }, // Fallback color for orange
  Domingo: { label: "Domingo", color: "hsl(var(--color-purple, 262 83.3% 57.8%))" }, // Fallback color for purple
} satisfies ChartConfig;

export function GymOccupancyChart({ logs, isLoading }: GymOccupancyChartProps) {
  const chartData = React.useMemo(() => {
    const hourlyData: { [hour: string]: { [day: string]: number } } = {};

    // Initialize hourly data structure
    for (let i = 0; i < 24; i++) {
      const hourStr = i.toString().padStart(2, "0") + ":00";
      hourlyData[hourStr] = {};
      daysOfWeek.forEach(day => {
        hourlyData[hourStr][day] = 0;
      });
    }

    logs.forEach(log => {
      try {
        const date = parseISO(log.timestamp);
        const dayOfWeek = getDay(date); // 0 for Sunday, 1 for Monday, etc.
        const hour = getHours(date);
        
        const dayName = daysOfWeek[dayOfWeek];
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
      <Card className="shadow-md mb-6">
        <CardHeader>
          <CardTitle>Ocupación del Gimnasio por Hora y Día</CardTitle>
          <CardDescription>Analizando registros de asistencia...</CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center items-center min-h-[200px]">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }
  
  const hasData = chartData.some(hourData => 
    daysOfWeek.some(day => (hourData[day as keyof typeof hourData] as number) > 0)
  );

  return (
    <Card className="shadow-md mb-6">
      <CardHeader>
        <CardTitle>Ocupación del Gimnasio por Hora y Día</CardTitle>
        <CardDescription>
          Número de check-ins registrados, agrupados por hora y día de la semana. 
          <div className="flex items-center text-xs text-muted-foreground mt-1">
            <Info className="h-3 w-3 mr-1" />
            Basado en los {logs.length} registros más recientes. Para patrones más precisos, se requiere un historial más amplio.
          </div>
        </CardDescription>
      </CardHeader>
      <CardContent>
        {hasData ? (
          <ChartContainer config={chartConfig} className="min-h-[200px] w-full"> {/* Removed aspect-video */}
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
              <ChartLegend content={<ChartLegendContent />} />
              {daysOfWeek.map((day) => (
                <Bar
                  key={day}
                  dataKey={day}
                  fill={chartConfig[day as keyof typeof chartConfig]?.color || "#8884d8"}
                  radius={4}
                />
              ))}
            </BarChart>
          </ChartContainer>
        ) : (
          <div className="flex flex-col justify-center items-center text-center min-h-[200px]">
            <p className="text-xl text-muted-foreground">No hay suficientes datos de asistencia para generar el gráfico.</p>
            <p className="text-sm text-muted-foreground">Se necesitan más registros de check-in.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
