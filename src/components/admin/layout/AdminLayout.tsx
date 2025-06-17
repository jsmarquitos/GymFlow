
'use client';

import { Loader2, AlertTriangle, Info } from "lucide-react";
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
    if (!authIsLoading) {
      if (!user || user.role !== 'admin') {
        router.replace('/');
      } else {
        setIsVerifying(false);
      }
    }
  }, [user, authIsLoading, router]);

  useEffect(() => {
    if (!db || !user || user.role !== 'admin' || isVerifying) {
      return () => {}; 
    }

    console.log('[AdminLayout] Setting up notifications listener for admin:', user.email);

    const notificationsRef = collection(db, ADMIN_NOTIFICATIONS_COLLECTION);
    const q = query(
      notificationsRef, 
      where("notifiedAdmin", "==", false), 
      orderBy("timestamp", "desc"),
      limit(5) 
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      console.log('[AdminLayout] Snapshot received, changes:', snapshot.docChanges().length);
      snapshot.docChanges().forEach(async (change) => {
        console.log('[AdminLayout] Change type:', change.type, 'Doc ID:', change.doc.id);
        if (change.type === "added") {
          const notification = { id: change.doc.id, ...change.doc.data() } as AdminNotificationEntry;
          console.log('[AdminLayout] New notification to process:', notification);
          
          let toastVariant: "default" | "destructive" = "default";
          let IconComponent: React.ElementType = Info; // Default icon

          switch (notification.checkinStatus as AdminNotificationStatus) {
            case 'error':
              toastVariant = "destructive";
              IconComponent = AlertTriangle;
              break;
            case 'warning':
              toastVariant = "default"; 
              IconComponent = AlertTriangle;
              break;
            case 'info': // For 'info', IconComponent remains Info and variant remains 'default'
            default:
              break;
          }

          toast({
            title: (
              <div className="flex items-center">
                <IconComponent className={`mr-2 h-5 w-5 ${notification.checkinStatus === 'error' ? 'text-destructive-foreground' : ''}`} />
                Alerta de Check-in ({notification.checkinStatus.toUpperCase()})
              </div>
            ),
            description: `DNI: ${notification.dniSearched}. Mensaje: ${notification.checkinMessage}`,
            variant: toastVariant,
            duration: 10000, 
          });

          try {
            const notificationDocRef = doc(db, ADMIN_NOTIFICATIONS_COLLECTION, notification.id!);
            await updateDoc(notificationDocRef, { notifiedAdmin: true });
            console.log('[AdminLayout] Notification marked as read:', notification.id);
          } catch (error) {
            console.error("[AdminLayout] Error al marcar notificación como leída:", error);
          }
        }
      });
    }, (error) => {
      console.error("[AdminLayout] Error listening to admin notifications:", error);
    });

    return () => {
      console.log('[AdminLayout] Unsubscribing from notifications listener.');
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
