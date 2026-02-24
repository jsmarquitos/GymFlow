'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Users, CreditCard, Activity, Receipt, Settings, UserCog, ClipboardList, BarChart, Landmark, Users2, LifeBuoy, Clock } from "lucide-react"; 
import type { NavItemConfig, UserRole } from "@/types";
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
import { Button } from "@/components/ui/button"; 
import { useAuth } from "@/hooks/useAuth"; // Import useAuth

const adminNavItems: NavItemConfig[] = [
  { href: "/admin/members", label: "Miembros", icon: Users, allowedRoles: ['admin', 'reception'] },
  { href: "/admin/payments", label: "Pagos", icon: Receipt, allowedRoles: ['admin', 'reception'] },
  { href: "/admin/attendance", label: "Asistencias", icon: ClipboardList, allowedRoles: ['admin', 'reception'] },
  { href: "/admin/staff-attendance", label: "Asistencia Personal", icon: Clock, allowedRoles: ['admin'] },
  { href: "/admin/occupancy", label: "Ocupación", icon: BarChart, allowedRoles: ['admin', 'reception'] }, 
  { href: "/admin/classes", label: "Clases", icon: Activity, allowedRoles: ['admin', 'reception'] },
  { href: "/admin/instructors", label: "Instructores", icon: UserCog, allowedRoles: ['admin'] },
  { href: "/admin/subscriptions", label: "Planes", icon: CreditCard, allowedRoles: ['admin'] },
  { href: "/admin/accounting", label: "Contabilidad", icon: Landmark, allowedRoles: ['admin'] }, 
  { href: "/admin/users", label: "Usuarios Sistema", icon: Users2, allowedRoles: ['admin'] },
  { href: "/admin/help", label: "Ayuda", icon: LifeBuoy, allowedRoles: ['admin', 'reception'] },
  { href: "/admin/settings", label: "Configuración", icon: Settings, allowedRoles: ['admin'] },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const { state: sidebarState, isMobile } = useSidebar();
  const { user } = useAuth(); // Get current user

  const visibleNavItems = adminNavItems.filter(item => {
    if (!user || !user.role) return false; // User not loaded or no role
    return item.allowedRoles?.includes(user.role);
  });

  return (
    <Sidebar collapsible="icon" variant="sidebar" side="left">
      <SidebarHeader className="p-4 flex justify-between items-center">
        <Link href="/admin/members" className="text-xl font-bold text-primary hover:text-primary/90 transition-colors">
          Menú Admin
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu className="gap-1.5">
          {visibleNavItems.map((item) => {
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
