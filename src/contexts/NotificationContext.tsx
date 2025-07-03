
"use client";

import { createContext, useState, type ReactNode } from 'react';
import type { AdminNotificationStatus } from '@/types';

interface NotificationContextType {
  notificationFlash: AdminNotificationStatus | null;
  setNotificationFlash: (status: AdminNotificationStatus | null) => void;
}

export const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notificationFlash, setNotificationFlash] = useState<AdminNotificationStatus | null>(null);

  return (
    <NotificationContext.Provider value={{ notificationFlash, setNotificationFlash }}>
      {children}
    </NotificationContext.Provider>
  );
}
