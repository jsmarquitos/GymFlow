'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Users, CreditCard, Activity, Receipt, Settings, ClipboardList, BarChart, Landmark, Users2, LifeBuoy, Clock } from "lucide-react"; 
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
import { useAuth } from "@/hooks/useAuth";

const adminNavItems: NavItemConfig[] = [
  { href: "/admin/members", label: "Miembros", icon: Users, allowedRoles: ['admin', 'reception'] },
  { href: "/admin/payments", label: "Pagos", icon: Receipt, allowedRoles: ['admin', 'reception'] },
  { href: "/admin/attendance", label: "Asistencias", icon: ClipboardList, allowedRoles: ['admin', 'reception'] },
  { href: "/admin/staff-attendance", label: "Asistencia Personal", icon: Clock, allowedRoles: ['admin', 'reception'] },
  { href: "/admin/occupancy", label: "Ocupación", icon: BarChart, allowedRoles: ['admin', 'reception'] }, 
  { href: "/admin/classes", label: "Clases", icon: Activity, allowedRoles: ['admin', 'reception'] },
  { href: "/admin/subscriptions", label: "Planes", icon: CreditCard, allowedRoles: ['admin'] },
  { href: "/admin/accounting", label: "Contabilidad", icon: Landmark, allowedRoles: ['admin'] }, 
  { href: "/admin/users", label: "Usuarios Sistema", icon: Users2, allowedRoles: ['admin'] },
  { href: "/admin/help", label: "Ayuda", icon: LifeBuoy, allowedRoles: ['admin', 'reception'] },
  { href: "/admin/settings", label: "Configuración", icon: Settings, allowedRoles: ['admin'] },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const { state: sidebarState, isMobile } = useSidebar();
  const { user } = useAuth();

  const visibleNavItems = adminNavItems.filter(item => {
    if (!user || !user.role) return false;
    return item.allowedRoles?.includes(user.role);
  });

  return (
    <Sidebar collapsible="icon" variant="sidebar" side="left">
      <SidebarHeader className="p-4 flex flex-col gap-2">
        <Link href="/admin/members" className="flex items-center gap-2 font-bold text-primary hover:text-primary/90 transition-colors">
          <div className="bg-primary text-primary-foreground p-1 rounded-md">
            <Activity className="h-5 w-5" />
          </div>
          <span className={cn(sidebarState === "collapsed" && !isMobile ? "hidden" : "inline-block")}>
            Admin GymFlow
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu className="gap-1 px-2">
          {visibleNavItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={isActive}
                  tooltip={item.label}
                  className={cn(
                    "transition-all duration-200",
                    isActive
                      ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                    "justify-start h-10"
                  )}
                >
                  <Link href={item.href} className="flex items-center w-full">
                    <item.icon className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isActive ? "text-primary-foreground" : "text-primary"
                    )} />
                     <span className={cn("ml-3 truncate", sidebarState === "collapsed" && !isMobile ? "hidden" : "inline-block")}>
                       {item.label}
                     </span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter className="p-3 mt-auto border-t border-sidebar-border space-y-2">
        <div className={cn("flex items-center", sidebarState === "collapsed" && !isMobile ? "justify-center" : "justify-between")}>
          <span className={cn("text-xs text-muted-foreground font-medium", sidebarState === "collapsed" && !isMobile ? "hidden" : "inline-block")}>Tema</span>
          <ThemeToggle />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}