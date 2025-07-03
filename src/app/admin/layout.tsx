'use client';

import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin/layout/AdminSidebar";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import { db } from "@/lib/firebaseConfig";
import { collection, query, orderBy, onSnapshot, doc, updateDoc, where, limit } from 'firebase/firestore';
import type { AdminNotificationEntry } from '@/types';
import { useToast } from "@/hooks/use-toast";
import { useNotification } from "@/hooks/useNotification";

export default function AdminRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading: authIsLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [isVerifying, setIsVerifying] = useState(true);
  const { setNotificationFlash } = useNotification();
  const notificationTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  const userRole = user?.role;

  useEffect(() => {
    if (!authIsLoading) {
      if (!user || (user.role !== 'admin' && user.role !== 'reception')) {
        router.replace('/');
      } else {
        setIsVerifying(false);
      }
    }
  }, [user, authIsLoading, router]);
  
  useEffect(() => {
    if (!userRole || !db || (userRole !== 'admin' && userRole !== 'reception')) {
        return;
    }

    const notificationsRef = collection(db, 'adminNotifications');
    // Simplified query to avoid composite index issues. We fetch the last few and filter on the client.
    const q = query(
      notificationsRef,
      orderBy('timestamp', 'desc'),
      limit(5) // Fetch a few recent ones to be safe
    );

    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        // Find the first un-notified document from the results
        const notificationDoc = snapshot.docs.find(doc => doc.data().notifiedAdmin === false);

        if (!notificationDoc) return; // No new notifications to show

        const notification = { id: notificationDoc.id, ...notificationDoc.data() } as AdminNotificationEntry & { id: string };
        
        setNotificationFlash(notification.checkinStatus);

        const notificationDocRef = doc(db, 'adminNotifications', notification.id);
        // Mark as notified so it doesn't show again
        updateDoc(notificationDocRef, { notifiedAdmin: true }).catch(err => console.error("Error updating notification doc:", err));

        if (notificationTimeoutRef.current) {
            clearTimeout(notificationTimeoutRef.current);
        }
        notificationTimeoutRef.current = setTimeout(() => {
            setNotificationFlash(null);
        }, 4000);
    }, 
    (error) => {
      // This error handler is crucial. If it fires, something is wrong with permissions or the basic query.
      console.error("Error en el listener de notificaciones en tiempo real:", error);
      toast({
        title: "Error de Notificaciones",
        description: "No se pudo conectar para recibir notificaciones. Por favor, revisa los permisos de la base de datos.",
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
  }, [userRole, toast, setNotificationFlash]);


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
        <div className="px-4 pt-6 pb-6 sm:px-6">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
