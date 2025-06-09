
'use client';

import { SidebarTrigger } from "@/components/ui/sidebar"; // Use the trigger from ui/sidebar
import { PanelLeft } from "lucide-react";

export function AdminPageHeader() {
  return (
    <header className="sticky top-0 z-30 flex h-auto items-center gap-4 border-b bg-background px-4 py-4 sm:static sm:h-auto sm:border-0 sm:bg-transparent sm:px-6">
      <SidebarTrigger className="md:hidden"> {/* Only show on mobile to toggle sidebar */}
        <PanelLeft className="h-5 w-5" />
        <span className="sr-only">Abrir/Cerrar Menú</span>
      </SidebarTrigger>
      <h1 className="text-2xl md:text-3xl font-bold text-primary">Panel de Administración</h1>
    </header>
  );
}
