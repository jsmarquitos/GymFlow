'use client';

import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin/layout/AdminSidebar";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import { db } from '@/lib/firebaseConfig';
import { collection, query, where, onSnapshot, doc, updateDoc, orderBy, limit } from 'firebase/firestore';
import { useToast } from "@/hooks/use-toast";
import type { AdminNotificationEntry } from "@/types";

const ADMIN_NOTIFICATIONS_COLLECTION = 'adminNotifications';

console.log('[AdminLayout COMPONENT MODULE LEVEL] src/components/admin/layout/AdminLayout.tsx loaded');

export default function AdminUILayoutComponent({ // Renamed function for clarity in thought process, actual export is AdminLayout
  children,
}: {
  children: React.ReactNode;
}) {
  console.log('[AdminLayout COMPONENT FUNCTION BODY ENTERED] src/components/admin/layout/AdminLayout.tsx function body entered.'); 
  const { user, isLoading: authIsLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [isVerifying, setIsVerifying] = useState(true);
  const { toast } = useToast();

  console.log(`[AdminLayout COMPONENT RENDER] Path: ${pathname}. Auth isLoading: ${authIsLoading}. User from useAuth: ${user ? `${user.email} (Role: ${user.role || 'N/A'})` : 'null'}. Current isVerifying: ${isVerifying}`);

  useEffect(() => {
    console.log(`[AdminLayout COMPONENT VERIFICATION EFFECT START] Path: ${pathname}. Auth isLoading: ${authIsLoading}. User: ${user ? `${user.email} (Role: ${user.role || 'N/A'})` : 'null'}. IsVerifying (at effect start): ${isVerifying}`);
    if (!authIsLoading) {
      console.log('[AdminLayout COMPONENT VERIFICATION EFFECT] Auth is resolved (authIsLoading is false).');
      if (user && (user.role === 'admin' || user.role === 'reception')) { // Corrected condition
        console.log(`[AdminLayout COMPONENT VERIFICATION EFFECT] User (${user.email}, Role: ${user.role}) IS authorized for admin panel. Setting isVerifying to false.`);
        setIsVerifying(false);
      } else {
        console.log(`[AdminLayout COMPONENT VERIFICATION EFFECT] User is NOT authorized or is null (User: ${user ? user.email : 'null'}, Role: ${user ? (user.role || 'N/A') : 'N/A'}).`);
        if (pathname.startsWith('/admin')) {
          console.log(`[AdminLayout COMPONENT VERIFICATION EFFECT] Current path (${pathname}) is an admin path. Unauthorized user. Redirecting to '/'.`);
          router.replace('/');
        } else {
          console.log(`[AdminLayout COMPONENT VERIFICATION EFFECT] Not on an admin path (${pathname}) and auth is resolved. Setting isVerifying to false.`);
          setIsVerifying(false);
        }
      }
    } else {
      console.log('[AdminLayout COMPONENT VERIFICATION EFFECT] Auth is still loading (authIsLoading is true). IsVerifying remains unchanged here.');
    }
  }, [user, authIsLoading, router, pathname]);


  useEffect(() => {
    // console.log(`[AdminLayout COMPONENT NOTIFICATION LISTENER EFFECT] Running. User: ${user ? user.email : 'null'}, Role: ${user ? user.role : 'null'}, isVerifying: ${isVerifying}, DB: ${!!db}`);
    
    if (!db) {
        // console.error("[AdminLayout COMPONENT NOTIFICATION LISTENER EFFECT] Firestore 'db' is not initialized! Listener cannot be set up.");
        return;
    }
    if (!user) {
        // console.warn("[AdminLayout COMPONENT NOTIFICATION LISTENER EFFECT] No user logged in. Listener not set up.");
        return;
    }
    if (user.role !== 'admin') { 
        // console.warn(`[AdminLayout COMPONENT NOTIFICATION LISTENER EFFECT] User ${user.email} (role: ${user.role}) is not an admin. Check-in notifications listener not set up for this role.`);
        return;
    }
    if (isVerifying) {
        // console.warn("[AdminLayout COMPONENT NOTIFICATION LISTENER EFFECT] Still verifying user status. Listener not set up yet.");
        return;
    }

    // console.log(`[AdminLayout COMPONENT NOTIFICATION LISTENER EFFECT] ✅ CONDITIONS MET. CONFIGURANDO listener para admin: ${user.email}. Collection: ${ADMIN_NOTIFICATIONS_COLLECTION}`);

    const notificationsRef = collection(db, ADMIN_NOTIFICATIONS_COLLECTION);
    const q = query(
      notificationsRef,
      where("notifiedAdmin", "==", false),
      orderBy("timestamp", "desc"),
      limit(5)
    );

    // console.log('[AdminLayout COMPONENT NOTIFICATION LISTENER EFFECT] Query para Firestore creado:', q);

    let unsubscribeSnapshot = () => {};
    try {
      unsubscribeSnapshot = onSnapshot(q, (snapshot) => {
        // console.log(`[AdminLayout COMPONENT NOTIFICATION LISTENER EFFECT] Received snapshot with ${snapshot.docs.length} new/modified notifications.`);
        snapshot.docChanges().forEach((change) => {
          if (change.type === "added" || change.type === "modified") {
            const notification = { id: change.doc.id, ...change.doc.data() } as AdminNotificationEntry;
            // console.log(`[AdminLayout COMPONENT NOTIFICATION LISTENER EFFECT] Processing notification: ${notification.id}, DNI: ${notification.dniSearched}, Message: ${notification.checkinMessage}, Status: ${notification.checkinStatus}`);

            let toastTitle = "Nuevo Check-in";
            let toastVariant: "default" | "destructive" = "default";

            switch (notification.checkinStatus) {
              case 'success':
                toastTitle = `Check-in Exitoso: ${notification.memberName || notification.dniSearched}`;
                break;
              case 'warning':
                toastTitle = `Advertencia Check-in: ${notification.memberName || notification.dniSearched}`;
                toastVariant = "default"; 
                break;
              case 'error':
                toastTitle = `Error Check-in: ${notification.memberName || notification.dniSearched}`;
                toastVariant = "destructive";
                break;
              case 'info':
                toastTitle = `Info Check-in: ${notification.dniSearched}`;
                break;
            }
            
            toast({
              title: toastTitle,
              description: notification.checkinMessage,
              variant: toastVariant,
              duration: 15000, 
            });

            const notifDocRef = doc(db, ADMIN_NOTIFICATIONS_COLLECTION, notification.id!);
            updateDoc(notifDocRef, { notifiedAdmin: true })
              .catch(err => console.error("Error updating notification as notified:", err));
          }
        });
      }, (error) => {
        console.error("[AdminLayout COMPONENT NOTIFICATION LISTENER EFFECT] ERROR en la suscripción onSnapshot:", error);
        toast({
          title: "Error de Notificaciones",
          description: "No se pudieron obtener las notificaciones de check-in en tiempo real. " + error.message,
          variant: "destructive",
          duration: 10000,
        });
      });
    } catch (e) {
        console.error("[AdminLayout COMPONENT NOTIFICATION LISTENER EFFECT] Error al intentar configurar onSnapshot:", e);
    }

    return () => {
      // console.log('[AdminLayout COMPONENT NOTIFICATION LISTENER EFFECT] Cleanup: Desuscribiendo listener de notificaciones.');
      unsubscribeSnapshot();
    };
  }, [user, isVerifying, toast]);


  if (authIsLoading || isVerifying) {
    console.log(`[AdminLayout COMPONENT RENDER] Showing loader because authIsLoading (${authIsLoading}) or isVerifying (${isVerifying}). Pathname: ${pathname}`);
    return (
      <div className="flex flex-col justify-center items-center min-h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
        <p className="text-lg text-muted-foreground">Verificando acceso al panel de administración...</p>
      </div>
    );
  }

  console.log(`[AdminLayout COMPONENT RENDER] Rendering admin panel. Auth isLoading: ${authIsLoading}, IsVerifying: ${isVerifying}. Pathname: ${pathname}`);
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
