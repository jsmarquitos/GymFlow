
'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Users, CreditCard, Activity, Receipt, Settings, UserCog, Award, ClipboardList } from "lucide-react";
import type { NavItemConfig } from "@/types";
import { cn } from "@/lib/utils";
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar
} from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/button"; // For potential mobile toggle if not using SidebarTrigger from header

const adminNavItems: NavItemConfig[] = [
  { href: "/admin/members", label: "Miembros", icon: Users, adminOnly: true },
  { href: "/admin/instructors", label: "Instructores", icon: UserCog, adminOnly: true },
  { href: "/admin/subscriptions", label: "Planes", icon: CreditCard, adminOnly: true },
  { href: "/admin/classes", label: "Clases", icon: Activity, adminOnly: true },
  { href: "/admin/payments", label: "Pagos", icon: Receipt, adminOnly: true },
  { href: "/admin/attendance", label: "Asistencias", icon: ClipboardList, adminOnly: true },
  // { href: "/admin/hierarchies", label: "Jerarquías", icon: Award, adminOnly: true }, // Removed from here
  { href: "/admin/settings", label: "Configuración", icon: Settings, adminOnly: true },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const { state: sidebarState, isMobile } = useSidebar();

  return (
    <Sidebar collapsible="icon" variant="sidebar" side="left">
      <SidebarHeader className="p-4 flex justify-between items-center">
        <Link href="/admin/members" className="text-xl font-bold text-primary hover:text-primary/90 transition-colors">
          GymFlow Admin
        </Link>
        {/* The SidebarTrigger for mobile is in AdminPageHeader */}
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu className="gap-1.5">
          {adminNavItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href));
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={isActive}
                  tooltip={item.label}
                  className={cn(
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent/90"
                      : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    "justify-start"
                  )}
                >
                  <Link href={item.href}>
                    <item.icon className={cn(
                      "mr-2 h-4 w-4",
                      isActive ? "text-sidebar-accent-foreground" : "text-primary"
                    )} />
                     <span className={cn(sidebarState === "collapsed" && !isMobile ? "hidden" : "inline-block")}>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter className="p-3 mt-auto border-t border-sidebar-border space-y-2">
        <div className={cn("flex items-center", sidebarState === "collapsed" && !isMobile ? "justify-center" : "justify-between")}>
          <span className={cn("text-xs text-muted-foreground", sidebarState === "collapsed" && !isMobile ? "hidden" : "inline-block")}>Tema</span>
          <ThemeToggle />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
