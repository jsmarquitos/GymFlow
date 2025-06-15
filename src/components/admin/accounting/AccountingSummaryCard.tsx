
"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface AccountingSummaryCardProps {
  title: string;
  value: number;
  icon: LucideIcon;
  colorClass?: string; // e.g., "text-green-500", "text-red-500"
  isLoading?: boolean;
}

export function AccountingSummaryCard({ title, value, icon: Icon, colorClass = "text-primary", isLoading }: AccountingSummaryCardProps) {
  return (
    <Card className="shadow">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className={cn("h-5 w-5", colorClass)} />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="h-8 w-3/4 animate-pulse rounded-md bg-muted" />
        ) : (
          <div className={cn("text-3xl font-bold", colorClass)}>
            ${value.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
