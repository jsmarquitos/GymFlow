
'use client';

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Users, CreditCard, Activity, Loader2, Receipt, Settings, ClipboardList, Dumbbell, UserCog } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { NavItemConfig } from "@/types";

// Simplified nav items for admin only. instructorAllowed is removed.
const adminNavItems: NavItemConfig[] = [
  { href: "/admin/members", label: "Miembros", icon: Users, adminOnly: true }, 
  { href: "/admin/instructors", label: "Instructores", icon: UserCog, adminOnly: true },
  { href: "/admin/subscriptions", label: "Planes", icon: CreditCard, adminOnly: true }, 
  { href: "/admin/classes", label: "Clases", icon: Activity, adminOnly: true }, 
  { href: "/admin/payments", label: "Pagos", icon: Receipt, adminOnly: true }, 
  { href: "/admin/routines-management", label: "Gestión de Rutinas", icon: Dumbbell, adminOnly: true }, 
  { href: "/admin/settings", label: "Configuración", icon: Settings, adminOnly: true }, 
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading: authIsLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [isVerifying, setIsVerifying] = useState(true);

  // No need to filter nav items if only admin can access
  // const visibleNavItems = adminNavItems; 

  useEffect(() => {
    if (!authIsLoading) {
      if (!user || user.role !== 'admin') { // Only admin can access
        router.replace('/'); // Redirect non-admins to home
      } else {
        setIsVerifying(false);
      }
    }
  }, [user, authIsLoading, router]);

  if (authIsLoading || isVerifying) {
    return (
      <div className="flex flex-col justify-center items-center min-h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
        <p className="text-lg text-muted-foreground">Verificando acceso al panel de administración...</p>
      </div>
    );
  }

  // If user is verified as admin
  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-3xl font-bold text-primary">Panel de Administración</h1>
        <nav className="flex flex-wrap gap-2">
          {adminNavItems.map((item) => { // Use adminNavItems directly
            const isActive = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href));
            return (
              <Button
                key={item.href}
                asChild
                variant="ghost"
                size="sm"
                className={cn(
                  "flex items-center space-x-2 rounded-md px-3 py-2 transition-colors",
                  isActive
                    ? "bg-accent text-accent-foreground hover:bg-accent/90"
                    : "text-foreground hover:bg-accent/10 hover:text-accent-foreground"
                )}
              >
                <Link href={item.href}>
                  <item.icon className={cn("mr-2 h-4 w-4", isActive ? "text-accent-foreground" : "text-primary")} /> {item.label}
                </Link>
              </Button>
            );
          })}
        </nav>
      </div>
      <div className="border-t pt-6">
        {children}
      </div>
    </div>
  );
}
