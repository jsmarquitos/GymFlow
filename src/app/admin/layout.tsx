'use client';

import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin/layout/AdminSidebar";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import { SoundManager } from "@/components/admin/layout/SoundManager";
import { db } from "@/lib/firebaseConfig";
import { collection, query, orderBy, onSnapshot, doc, updateDoc, limit } from 'firebase/firestore';
import type { AdminNotificationEntry } from '@/types';
import { useToast } from "@/hooks/use-toast";
import { useNotification } from "@/hooks/useNotification";
import { cn } from "@/lib/utils";

export default function AdminRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading: authIsLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [isVerifying, setIsVerifying] = useState(true);
  const { notificationFlash, setNotificationFlash, setSoundToPlay } = useNotification();
  const notificationTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const processedNotificationIds = useRef(new Set<string>());
  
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
    // Simplified query to get the latest notification. This only requires a simple index on timestamp.
    const q = query(
      notificationsRef,
      orderBy('timestamp', 'desc'),
      limit(1)
    );

    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          // Process only new additions that haven't been seen by this client session.
          if (change.type === "added" && !processedNotificationIds.current.has(change.doc.id)) {
            const notification = { id: change.doc.id, ...change.doc.data() } as AdminNotificationEntry & { id: string };
            
            processedNotificationIds.current.add(notification.id);
            
            // Trigger visual flash
            setNotificationFlash(notification.checkinStatus);
            // Trigger sound alert
            setSoundToPlay(notification.checkinStatus);

            // Mark as notified in Firestore. This is good practice to prevent re-processing
            // by other sessions or if the app logic changes.
            if (!notification.notifiedAdmin) {
              const notificationDocRef = doc(db, 'adminNotifications', notification.id);
              updateDoc(notificationDocRef, { notifiedAdmin: true }).catch(err => console.error("Error updating notification doc:", err));
            }

            // Set a timeout to clear the flash effect
            if (notificationTimeoutRef.current) {
                clearTimeout(notificationTimeoutRef.current);
            }
            notificationTimeoutRef.current = setTimeout(() => {
                setNotificationFlash(null);
            }, 4000);
          }
        });
    }, 
    (error) => {
      console.error("Error en el listener de notificaciones en tiempo real:", error);
      toast({
        title: "Error de Notificaciones",
        description: "No se pudo conectar para recibir notificaciones. Por favor, revisa los permisos e índices de la base de datos.",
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
  }, [userRole, toast, setNotificationFlash, setSoundToPlay]);


  if (authIsLoading || isVerifying) {
    return (
      <div className="flex flex-col justify-center items-center min-h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
        <p className="text-lg text-muted-foreground">Verificando acceso al panel de administración...</p>
      </div>
    );
  }

  const flashClass = {
    success: 'bg-green-500/25',
    warning: 'bg-yellow-500/25',
    error: 'bg-red-500/25',
    info: 'bg-blue-500/25',
  }[notificationFlash || ''] || '';

  return (
    <SidebarProvider>
      <AdminSidebar />
      <SidebarInset className={cn("transition-colors duration-500", flashClass)}>
        <AdminPageHeader />
        <SoundManager />
        <div className="px-4 pt-6 pb-6 sm:px-6">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
