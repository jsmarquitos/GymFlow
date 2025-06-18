'use client';

import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin/layout/AdminSidebar";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";

export default function AdminRouteLayout({ // Renamed for clarity in thought process, actual name is AdminLayout
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading: authIsLoading } = useAuth();
  const router = useRouter();
  const [isVerifying, setIsVerifying] = useState(true);

  useEffect(() => {
    // This useEffect handles the top-level guard for /admin routes
    if (!authIsLoading) {
      if (!user || (user.role !== 'admin' && user.role !== 'reception')) { // Corrected condition
        router.replace('/');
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

  return (
    <SidebarProvider>
      <AdminSidebar />
      <SidebarInset>
        <AdminPageHeader />
        <div className="px-4 pt-6 pb-6 sm:px-6"> {/* Main content padding with pt-6 added */}
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
