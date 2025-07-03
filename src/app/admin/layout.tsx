'use client';

import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin/layout/AdminSidebar";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import { db } from "@/lib/firebaseConfig";
import { collection, query, orderBy, onSnapshot, doc, updateDoc, limit } from 'firebase/firestore';
import type { AdminNotificationEntry, AdminNotificationStatus } from '@/types';
import { useToast } from "@/hooks/use-toast";

export default function AdminRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading: authIsLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [isVerifying, setIsVerifying] = useState(true);
  const [notificationFlash, setNotificationFlash] = useState<AdminNotificationStatus | null>(null);
  const notificationTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  const userRole = user?.role; // Use a stable primitive for the dependency array

  useEffect(() => {
    if (!authIsLoading) {
      if (!user || (user.role !== 'admin' && user.role !== 'reception')) {
        router.replace('/');
      } else {
        setIsVerifying(false);
      }
    }
  }, [user, authIsLoading, router]);
  
  // Firestore listener for check-in notifications
  useEffect(() => {
    // Depend on the stable userRole primitive
    if (!userRole || !db || (userRole !== 'admin' && userRole !== 'reception')) {
        return;
    }

    const notificationsRef = collection(db, 'adminNotifications');
    // This simplified query only needs a single-field index on 'timestamp', avoiding the composite index issue.
    const q = query(
      notificationsRef,
      orderBy('timestamp', 'desc'),
      limit(1)
    );

    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        if (!snapshot.empty) {
            const notificationDoc = snapshot.docs[0];
            const notification = { id: notificationDoc.id, ...notificationDoc.data() } as AdminNotificationEntry & { id: string };

            // Only trigger the flash if the latest notification hasn't been seen yet.
            if (notification.notifiedAdmin === false) {
              const processNewest = async () => {
                  setNotificationFlash(notification.checkinStatus);

                  const notificationDocRef = doc(db, 'adminNotifications', notification.id);
                  await updateDoc(notificationDocRef, { notifiedAdmin: true });

                  if (notificationTimeoutRef.current) {
                      clearTimeout(notificationTimeoutRef.current);
                  }
                  notificationTimeoutRef.current = setTimeout(() => {
                      setNotificationFlash(null);
                  }, 4000);
              };

              processNewest().catch(console.error);
            }
        }
    }, 
    (error) => {
      console.error("Error en el listener de notificaciones en tiempo real:", error);
      toast({
        title: "Error de Notificaciones",
        description: "No se pudo conectar para recibir notificaciones. Es posible que haya un problema con la base de datos o los permisos.",
        variant: "destructive",
        duration: 10000,
      });
    });

    return () => {
        unsubscribe();
        if (notificationTimeoutRef.current) {
            clearTimeout(notificationTimeoutRef.current);
        }
    };
  }, [userRole, toast]); // Use userRole dependency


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
        <AdminPageHeader notificationStatus={notificationFlash} />
        <div className="px-4 pt-6 pb-6 sm:px-6">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
