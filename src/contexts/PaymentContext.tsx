
"use client";

import type { PaymentRecord } from "@/types";
import { MOCK_PAYMENT_RECORDS } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db, serverTimestamp } from '@/lib/firebaseConfig';
import { collection, query, orderBy, onSnapshot, addDoc, doc, updateDoc, deleteDoc, writeBatch, getDocs, limit } from 'firebase/firestore';
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import { v4 as uuidv4 } from 'uuid';

interface PaymentContextType {
  payments: PaymentRecord[];
  addPayment: (newPayment: Omit<PaymentRecord, 'id'>) => Promise<PaymentRecord | undefined>;
  updatePayment: (updatedPayment: PaymentRecord) => Promise<void>;
  deletePayment: (paymentId: string) => Promise<void>;
  isLoading: boolean;
  getPaymentsByMemberId: (memberId: string) => PaymentRecord[];
}

export const PaymentContext = createContext<PaymentContextType | undefined>(undefined);

const PAYMENTS_COLLECTION = 'payments';

const cleanData = (obj: any) => {
  const newObj = { ...obj };
  Object.keys(newObj).forEach(key => {
    if (newObj[key] === undefined) {
      newObj[key] = null;
    }
  });
  return newObj;
};

export function PaymentProvider({ children }: { children: ReactNode }) {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user, isLoading: authIsLoading } = useAuth();

  useEffect(() => {
    let unsubscribe = () => {};
    const initializeAndListen = async () => {
      if (!db) { setPayments([]); setIsLoading(false); return; }
      setIsLoading(true);
      const paymentsRef = collection(db, PAYMENTS_COLLECTION);
      try {
        const initialCheck = await getDocs(query(paymentsRef, limit(1)));
        if (initialCheck.empty && MOCK_PAYMENT_RECORDS.length > 0) {
          const batch = writeBatch(db);
          MOCK_PAYMENT_RECORDS.forEach(p => {
            const id = p.id || uuidv4();
            batch.set(doc(db, PAYMENTS_COLLECTION, id), cleanData({ ...p, id }));
          });
          await batch.commit();
        }
      } catch(e) {}
      unsubscribe = onSnapshot(query(paymentsRef, orderBy('paymentDate', 'desc'), limit(1000)), (snap) => {
        setPayments(snap.docs.map(d => ({ id: d.id, ...d.data() } as PaymentRecord)));
        setIsLoading(false);
      });
    };
    if (!authIsLoading) initializeAndListen();
    return () => unsubscribe();
  }, [authIsLoading]);

  const addPayment = useCallback(async (data: Omit<PaymentRecord, 'id'>) => {
    if (!db) return undefined;
    try {
      const sanitized = cleanData({ ...data, createdAt: serverTimestamp() });
      const docRef = await addDoc(collection(db, PAYMENTS_COLLECTION), sanitized);
      return { id: docRef.id, ...data, createdAt: new Date() } as PaymentRecord;
    } catch (e) { return undefined; }
  }, []);

  const updatePayment = useCallback(async (data: PaymentRecord) => {
    if (!db) return;
    try {
      const { id, createdAt, ...rest } = data;
      await updateDoc(doc(db, PAYMENTS_COLLECTION, id), cleanData(rest));
    } catch (e) {}
  }, []);

  const deletePayment = useCallback(async (id: string) => {
    if (!db) return;
    try { await deleteDoc(doc(db, PAYMENTS_COLLECTION, id)); } catch (e) {}
  }, []);

  return (
    <PaymentContext.Provider value={{ payments, addPayment, updatePayment, deletePayment, isLoading, getPaymentsByMemberId: (mid) => payments.filter(p => p.memberId === mid) }}>
      {children}
    </PaymentContext.Provider>
  );
}
