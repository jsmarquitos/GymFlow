
'use client';

import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin/layout/AdminSidebar";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import { db } from "@/lib/firebaseConfig";
import { collection, query, where, orderBy, limit, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import type { AdminNotificationEntry, AdminNotificationStatus } from '@/types';

export default function AdminRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading: authIsLoading } = useAuth();
  const router = useRouter();
  const [isVerifying, setIsVerifying] = useState(true);
  const [notificationFlash, setNotificationFlash] = useState<AdminNotificationStatus | null>(null);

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
    if (!user || !db || (user.role !== 'admin' && user.role !== 'reception')) return;

    const notificationsRef = collection(db, 'adminNotifications');
    const q = query(
      notificationsRef,
      where('notifiedAdmin', '==', false),
      orderBy('timestamp', 'desc'),
      limit(1)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docChanges().forEach(async (change) => {
        if (change.type === "added") {
          const notification = { id: change.doc.id, ...change.doc.data() } as AdminNotificationEntry & { id: string };
          
          setNotificationFlash(notification.checkinStatus);

          const notificationDocRef = doc(db, 'adminNotifications', notification.id);
          try {
            await updateDoc(notificationDocRef, { notifiedAdmin: true });
          } catch (error) {
            console.error("Error al marcar la notificación como vista:", error);
          }
          
          setTimeout(() => {
            setNotificationFlash(null);
          }, 4000); // El flash visual dura 4 segundos
        }
      });
    }, (error) => {
        console.error("Error en el listener de notificaciones:", error);
    });

    return () => unsubscribe();
  }, [user]);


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
