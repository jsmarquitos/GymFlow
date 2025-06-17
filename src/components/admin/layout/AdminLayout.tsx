
'use client';

import { Loader2, AlertTriangle, Info, CheckCircle, UserCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin/layout/AdminSidebar";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import { db } from '@/lib/firebaseConfig';
import { collection, query, where, onSnapshot, doc, updateDoc, orderBy, limit } from 'firebase/firestore';
import { useToast } from "@/hooks/use-toast";
import type { AdminNotificationEntry, AdminNotificationStatus } from "@/types";

const ADMIN_NOTIFICATIONS_COLLECTION = 'adminNotifications';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading: authIsLoading } = useAuth();
  const router = useRouter();
  const [isVerifying, setIsVerifying] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    console.log('[AdminLayout VERIFICATION EFFECT] Running. Auth isLoading:', authIsLoading, 'User:', user ? { email: user.email, role: user.role } : null);
    if (!authIsLoading) {
      if (!user || user.role !== 'admin') {
        console.log('[AdminLayout VERIFICATION EFFECT] User not admin or not logged in, redirecting. User:', user ? { email: user.email, role: user.role } : null);
        router.replace('/');
      } else {
        console.log('[AdminLayout VERIFICATION EFFECT] User is admin, setting isVerifying to false. User:', user ? { email: user.email, role: user.role } : null);
        setIsVerifying(false);
      }
    } else {
      console.log('[AdminLayout VERIFICATION EFFECT] Auth is still loading.');
    }
  }, [user, authIsLoading, router]);

  useEffect(() => {
    console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Attempting to set up listener. User:', user ? { email: user.email, role: user.role } : null, 'isVerifying:', isVerifying, 'DB initialized:', !!db);
    console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Toast function available:', typeof toast === 'function');

    const conditions = {
        dbInitialized: !!db,
        userExists: !!user,
        userIsAdmin: user?.role === 'admin',
        isNotVerifying: !isVerifying,
    };
    const canSetupListener = conditions.dbInitialized && conditions.userExists && conditions.userIsAdmin && conditions.isNotVerifying;

    if (!canSetupListener) {
      console.warn('[AdminLayout NOTIFICATION LISTENER EFFECT] Listener de notificaciones NO configurado. Revisar condiciones. Current state:', {
        db: !!db,
        user: user ? { email: user.email, role: user.role } : null,
        userRoleAdmin: user?.role === 'admin',
        isVerifying: isVerifying,
        finalCanSetup: canSetupListener
      });
      return () => {
        console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Cleanup (listener was not set up).');
      };
    }

    console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] ✅ CONFIGURANDO listener de notificaciones para admin:', user?.email);

    const notificationsRef = collection(db, ADMIN_NOTIFICATIONS_COLLECTION);
    const q = query(
      notificationsRef,
      where("notifiedAdmin", "==", false),
      orderBy("timestamp", "desc"),
      limit(5)
    );

    console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Query para Firestore creado:', q);

    const unsubscribe = onSnapshot(q, (snapshot) => {
      console.log(`[AdminLayout NOTIFICATION LISTENER EFFECT] Listener de notificaciones: Snapshot callback INVOCADO. Empty: ${snapshot.empty}. Doc changes: ${snapshot.docChanges().length}. Docs en snapshot: ${snapshot.docs.length}`);
      if (snapshot.empty) {
        console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Listener de notificaciones: Snapshot vacío (no hay notificaciones pendientes que cumplan la query).');
      }
      snapshot.docChanges().forEach(async (change) => {
        const notificationData = change.doc.data();
        console.log(`[AdminLayout NOTIFICATION LISTENER EFFECT] Listener de notificaciones: Procesando cambio de tipo '${change.type}', ID Doc: ${change.doc.id}`, 'Datos:', JSON.stringify(notificationData));

        if (change.type === "added") {
          const notification = { id: change.doc.id, ...notificationData } as AdminNotificationEntry;
          console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Listener de notificaciones: Nueva notificación para procesar (type added):', JSON.stringify(notification, null, 2));

          if (notification.notifiedAdmin === false) {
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
                toastVariant = "default";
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
            console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Intentando mostrar toast para notificación ID:', notification.id, 'Contenido:', toastContent);
            toast(toastContent);
            console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Toast invocado para ID:', notification.id);

            try {
              const notificationDocRef = doc(db, ADMIN_NOTIFICATIONS_COLLECTION, notification.id!);
              await updateDoc(notificationDocRef, { notifiedAdmin: true });
              console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Listener de notificaciones: Notificación marcada como leída:', notification.id);
            } catch (error) {
              console.error("[AdminLayout NOTIFICATION LISTENER EFFECT] Listener de notificaciones: Error al marcar notificación como leída:", error);
            }
          } else {
             console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Listener de notificaciones: Notificación ID:', notification.id, 'recibida con type "added" pero notifiedAdmin no era false. Valor:', notification.notifiedAdmin);
          }
        } else {
           console.log(`[AdminLayout NOTIFICATION LISTENER EFFECT] Listener de notificaciones: Cambio de tipo '${change.type}' no procesado para toast (ID: ${change.doc.id}). Esto es normal para modificaciones o eliminaciones de notificaciones ya procesadas.`);
        }
      });
    }, (error) => {
      console.error("[AdminLayout NOTIFICATION LISTENER EFFECT] Listener de notificaciones: ERROR en la suscripción onSnapshot:", error);
      toast({
        title: "Error de Notificaciones",
        description: "No se pudieron obtener las notificaciones de check-in en tiempo real. " + error.message,
        variant: "destructive",
        duration: 10000,
      });
    });

    return () => {
      console.log('[AdminLayout NOTIFICATION LISTENER EFFECT] Cleanup (listener unsubscribing).');
      unsubscribe();
    };
  }, [user, toast, isVerifying]);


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

