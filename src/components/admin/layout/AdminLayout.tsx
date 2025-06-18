
'use client';

import { Loader2, AlertTriangle, Info, CheckCircle, UserCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter, usePathname } from "next/navigation"; // Import usePathname
import { useEffect, useState } from "react";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin/layout/AdminSidebar";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import { db } from '@/lib/firebaseConfig';
import { collection, query, where, onSnapshot, doc, updateDoc, orderBy, limit } from 'firebase/firestore';
import { useToast } from "@/hooks/use-toast";
import type { AdminNotificationEntry, AdminNotificationStatus } from "@/types";

const ADMIN_NOTIFICATIONS_COLLECTION = 'adminNotifications';

console.log('[AdminLayout MODULE LEVEL] AdminLayout.tsx loaded');

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  console.log('[AdminLayout RENDER] Component rendering/re-rendering.');
  const { user, isLoading: authIsLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname(); // Get current pathname
  const [isVerifying, setIsVerifying] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    console.log(`[AdminLayout VERIFICATION EFFECT] Path: ${pathname}. Auth isLoading: ${authIsLoading}. User: ${user ? `${user.email} (Role: ${user.role || 'N/A'})` : 'null'}. IsVerifying: ${isVerifying}`);
    if (!authIsLoading) {
      // If auth is resolved
      if (!user || (user.role !== 'admin' && user.role !== 'reception')) {
        // If no user, OR user exists but is NOT admin/reception
        if (pathname.startsWith('/admin')) {
          // And current path IS an admin path
          console.log(`[AdminLayout VERIFICATION EFFECT] User (Email: ${user?.email || 'N/A'}, Role: ${user?.role || 'N/A'}) is not authorized for the admin panel OR is not logged in. Current path: ${pathname}. Redirecting to '/'. This can happen if an admin creates a new non-admin user, as the auth state temporarily reflects the new user.`);
          router.replace('/');
        } else {
          // Not on an admin path, so no redirect needed from here.
          // Verification is complete for non-admin paths.
          console.log(`[AdminLayout VERIFICATION EFFECT] Not on an admin path (${pathname}). isVerifying set to false.`);
          setIsVerifying(false);
        }
      } else {
        // User exists AND IS admin or reception
        console.log(`[AdminLayout VERIFICATION EFFECT] User (Email: ${user.email}, Role: ${user.role}) IS authorized for admin panel. Current path: ${pathname}. Setting isVerifying to false.`);
        setIsVerifying(false);
      }
    } else {
      console.log('[AdminLayout VERIFICATION EFFECT] Auth is still loading.');
    }
  }, [user, authIsLoading, router, pathname]); // Added pathname

  useEffect(() => {
    console.log(`[AdminLayout NOTIFICATION LISTENER EFFECT] Running. User: ${user ? user.email : 'null'}, Role: ${user ? user.role : 'null'}, isVerifying: ${isVerifying}, DB: ${!!db}`);
    
    if (!db) {
        console.error("[AdminLayout NOTIFICATION LISTENER EFFECT] Firestore 'db' is not initialized! Listener cannot be set up.");
        return;
    }
    if (!user) {
        console.warn("[AdminLayout NOTIFICATION LISTENER EFFECT] No user logged in. Listener not set up.");
        return;
    }
    if (user.role !== 'admin') { 
        console.warn(`[AdminLayout NOTIFICATION LISTENER EFFECT] User ${user.email} (role: ${user.role}) is not an admin. Check-in notifications listener not set up for this role.`);
        return;
    }
    if (isVerifying) {
        console.warn("[AdminLayout NOTIFICATION LISTENER EFFECT] Still verifying user status. Listener not set up yet.");
        return;
    }

    console.log(`[AdminLayout NOTIFICATION LISTENER EFFECT] ✅ CONDITIONS MET. CONFIGURANDO listener para admin: ${user.email}. Collection: ${ADMIN_NOTIFICATIONS_COLLECTION}`);

    const notificationsRef = collection(db, ADMIN_NOTIFICATIONS_COLLECTION);
    const q = query(
      notificationsRef,
      where("notifiedAdmin", "==", false),
      orderBy("timestamp", "desc"),
      limit(5)
    );

    console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Query para Firestore creado:', q);

    let unsubscribeSnapshot = () => {};
    try {
      unsubscribeSnapshot = onSnapshot(q, (snapshot) => {
        console.log(`[AdminLayout NOTIFICATION LISTENER EFFECT] >>> SNAPSHOT CALLBACK INVOCADO. Empty: ${snapshot.empty}. Doc changes: ${snapshot.docChanges().length}. Docs count: ${snapshot.docs.length}`);
        if (snapshot.empty) {
          console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Snapshot vacío (no hay notificaciones pendientes).');
        }
        snapshot.docChanges().forEach(async (change) => {
          const notificationData = change.doc.data();
          console.log(`[AdminLayout NOTIFICATION LISTENER EFFECT] Procesando cambio tipo '${change.type}', ID Doc: ${change.doc.id}`, 'Datos:', JSON.stringify(notificationData));

          if (change.type === "added" && notificationData.notifiedAdmin === false) {
            const notification = { id: change.doc.id, ...notificationData } as AdminNotificationEntry;
            console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Nueva notificación para procesar (added & notifiedAdmin=false):', JSON.stringify(notification, null, 2));

            let toastVariant: "default" | "destructive" = "default";
            let IconComponent: React.ElementType = Info;
            let titlePrefix = "Info de Check-in";
            let iconColorClass = "text-blue-500 dark:text-blue-400";

            switch (notification.checkinStatus) {
              case 'success':
                IconComponent = CheckCircle;
                titlePrefix = "Check-in Exitoso";
                iconColorClass = "text-green-500 dark:text-green-400";
                break;
              case 'error':
                toastVariant = "destructive";
                IconComponent = AlertTriangle;
                titlePrefix = "Error en Check-in";
                iconColorClass = "text-red-500 dark:text-red-400"; 
                break;
              case 'warning':
                toastVariant = "default"; // Should be 'default' for warnings, or a specific 'warning' variant if theme supports
                IconComponent = AlertTriangle;
                titlePrefix = "Advertencia en Check-in";
                iconColorClass = "text-orange-500 dark:text-orange-400";
                break;
              case 'info': 
                IconComponent = Info;
                titlePrefix = "Info de Check-in";
                iconColorClass = "text-blue-500 dark:text-blue-400";
                break;
            }

            let description = `DNI: ${notification.dniSearched}.`;
            if (notification.memberName) {
              description += ` Miembro: ${notification.memberName}.`;
            }
            description += ` Mensaje: ${notification.checkinMessage}`;
            
            const toastContent = {
              title: (
                <div className="flex items-center">
                  <IconComponent className={`mr-2 h-5 w-5 ${iconColorClass}`} />
                  {titlePrefix} ({notification.checkinStatus.toUpperCase()})
                </div>
              ),
              description: description,
              variant: toastVariant,
              duration: 10000,
            };
            console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Intentando mostrar toast para notificación ID:', notification.id, 'Contenido:', JSON.stringify(toastContent));
            toast(toastContent);
            console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Toast invocado para ID:', notification.id);

            try {
              const notificationDocRef = doc(db, ADMIN_NOTIFICATIONS_COLLECTION, notification.id!);
              await updateDoc(notificationDocRef, { notifiedAdmin: true });
              console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Notificación marcada como leída:', notification.id);
            } catch (error) {
              console.error("[AdminLayout NOTIFICATION LISTENER EFFECT] Error al marcar notificación como leída:", error);
            }
          } else {
             console.log(`[AdminLayout NOTIFICATION LISTENER EFFECT] Cambio tipo '${change.type}' (ID: ${change.doc.id}) no procesado para toast. notifiedAdmin: ${notificationData.notifiedAdmin}`);
          }
        });
      }, (error) => {
        console.error("[AdminLayout NOTIFICATION LISTENER EFFECT] ERROR en la suscripción onSnapshot:", error);
        toast({
          title: "Error de Notificaciones",
          description: "No se pudieron obtener las notificaciones de check-in en tiempo real. " + error.message,
          variant: "destructive",
          duration: 10000,
        });
      });
    } catch (e) {
        console.error("[AdminLayout NOTIFICATION LISTENER EFFECT] Error al intentar configurar onSnapshot:", e);
    }

    return () => {
      console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Cleanup: Desuscribiendo listener de notificaciones.');
      unsubscribeSnapshot();
    };
  }, [user, isVerifying, toast]);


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
