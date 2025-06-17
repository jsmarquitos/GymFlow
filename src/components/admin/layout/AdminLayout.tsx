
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
import type { AdminNotificationEntry } from "@/types";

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

    const notificationsRef = collection(db, ADMIN_NOTIFICATIONS_COLLECTION);
    const q = query(
      notificationsRef, 
      where("notifiedAdmin", "==", false), 
      orderBy("timestamp", "desc"),
      limit(5) // Limit to prevent overwhelming listeners, adjust as needed
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docChanges().forEach(async (change) => {
        if (change.type === "added") {
          const notification = { id: change.doc.id, ...change.doc.data() } as AdminNotificationEntry;
          
          let toastVariant: "default" | "destructive" = "default";
          let IconComponent = Info;

          if (notification.checkinStatus === 'error') {
            toastVariant = "destructive";
            IconComponent = AlertTriangle;
          } else if (notification.checkinStatus === 'warning') {
            toastVariant = "default"; // Using default for warning, could be custom
            IconComponent = AlertTriangle;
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
            duration: 10000, // 10 segundos
          });

          // Marcar como notificado
          try {
            const notificationDocRef = doc(db, ADMIN_NOTIFICATIONS_COLLECTION, notification.id!);
            await updateDoc(notificationDocRef, { notifiedAdmin: true });
          } catch (error) {
            console.error("Error al marcar notificación como leída:", error);
          }
        }
      });
    }, (error) => {
      console.error("Error al escuchar notificaciones de admin:", error);
    });

    return () => unsubscribe();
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
