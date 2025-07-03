
'use client';

import { SidebarTrigger } from "@/components/ui/sidebar";
import { PanelLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AdminNotificationStatus } from '@/types';

interface AdminPageHeaderProps {
  notificationStatus?: AdminNotificationStatus | null;
}

export function AdminPageHeader({ notificationStatus }: AdminPageHeaderProps) {

  const flashClass = {
    success: 'bg-green-500/20 border-green-500/30',
    warning: 'bg-yellow-500/20 border-yellow-500/30',
    error: 'bg-red-500/20 border-red-500/30',
    info: 'bg-blue-500/20 border-blue-500/30',
  }[notificationStatus || ''] || '';

  return (
    <header className={cn(
      "flex h-auto items-center gap-4 border-b bg-background px-4 pt-2 pb-3 sm:px-6 transition-colors duration-500",
      flashClass
    )}>
      <SidebarTrigger className="md:hidden">
        <PanelLeft className="h-5 w-5" />
        <span className="sr-only">Abrir/Cerrar Menú</span>
      </SidebarTrigger>
      <h1 className="text-2xl md:text-3xl font-bold text-primary">Panel de Administración</h1>
    </header>
  );
}
