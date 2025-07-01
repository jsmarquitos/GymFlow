'use client';

import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin/layout/AdminSidebar";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import { useToast } from "@/hooks/use-toast";
import { db } from '@/lib/firebaseConfig';
import { collection, query, where, onSnapshot, doc, updateDoc, orderBy, limit } from 'firebase/firestore';
import type { AdminNotificationEntry } from "@/types";

const ADMIN_NOTIFICATIONS_COLLECTION = 'adminNotifications';

export default function AdminRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading: authIsLoading } = useAuth();
  const router = useRouter();
  const [isVerifying, setIsVerifying] = useState(true);
  const { toast } = useToast();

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
    if (!db || !user || (user.role !== 'admin' && user.role !== 'reception') || isVerifying) {
        return;
    }

    const notificationsRef = collection(db, ADMIN_NOTIFICATIONS_COLLECTION);
    const q = query(
      notificationsRef,
      where("notifiedAdmin", "==", false),
      orderBy("timestamp", "desc"),
      limit(5)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === "added" || change.type === "modified") {
          const notification = { id: change.doc.id, ...change.doc.data() } as AdminNotificationEntry;
          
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
      console.error("Error listening to admin notifications:", error);
      toast({
        title: "Error de Notificaciones",
        description: "No se pudieron obtener las notificaciones en tiempo real.",
        variant: "destructive",
      });
    });

    return () => unsubscribe();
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
