
'use client';

import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin/layout/AdminSidebar";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import { db } from "@/lib/firebaseConfig";
import { collection, query, where, orderBy, onSnapshot, doc, updateDoc } from 'firebase/firestore';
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
  const notificationTimeoutRef = useRef<NodeJS.Timeout | null>(null);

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
    if (!user || !db || (user.role !== 'admin' && user.role !== 'reception')) {
        return;
    }

    const notificationsRef = collection(db, 'adminNotifications');
    const q = query(
      notificationsRef,
      where('notifiedAdmin', '==', false),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
        if (snapshot.empty) {
            return;
        }

        const processChanges = async () => {
            for (const docChange of snapshot.docChanges()) {
                if (docChange.type === 'added') {
                    const notification = { id: docChange.doc.id, ...docChange.doc.data() } as AdminNotificationEntry & { id: string };
                    
                    setNotificationFlash(notification.checkinStatus);

                    const notificationDocRef = doc(db, 'adminNotifications', notification.id);
                    await updateDoc(notificationDocRef, { notifiedAdmin: true });

                    if (notificationTimeoutRef.current) {
                        clearTimeout(notificationTimeoutRef.current);
                    }
                    notificationTimeoutRef.current = setTimeout(() => {
                        setNotificationFlash(null);
                    }, 4000);
                }
            }
        };

        processChanges().catch(console.error);
    });

    return () => {
        unsubscribe();
        if (notificationTimeoutRef.current) {
            clearTimeout(notificationTimeoutRef.current);
        }
    };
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
