
"use client";

import type { PaymentRecord } from "@/types";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, query, orderBy, onSnapshot, addDoc, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";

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

export function PaymentProvider({ children }: { children: ReactNode }) {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user, isLoading: authIsLoading } = useAuth();

  useEffect(() => {
    let unsubscribe = () => {};

    const loadPayments = () => {
      if (!db) {
        console.error("Firestore no está inicializado (PaymentContext).");
        setPayments([]);
        setIsLoading(false);
        return;
      }

      const q = query(collection(db, PAYMENTS_COLLECTION), orderBy('paymentDate', 'desc'));
      unsubscribe = onSnapshot(q, (querySnapshot) => {
        const fetchedPayments = querySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as PaymentRecord));
        setPayments(fetchedPayments);
        setIsLoading(false);
      }, (error) => {
        console.error("Error al obtener pagos de Firestore (PaymentContext):", error);
        setPayments([]);
        setIsLoading(false);
      });
    };

    if (!authIsLoading) {
      if ((user && (user.role === 'admin' || user.role === 'reception')) || !user) {
        setIsLoading(true);
        loadPayments();
      } else {
        setPayments([]);
        setIsLoading(false);
      }
    } else {
      setIsLoading(true);
    }

    return () => unsubscribe();
  }, [user, authIsLoading]);

  const addPayment = useCallback(async (newPaymentData: Omit<PaymentRecord, 'id'>): Promise<PaymentRecord | undefined> => {
    if (!db) {
      console.error("Firestore no inicializado (PaymentContext).");
      toast({ title: "Error de Base de Datos", description: "No se pudo registrar el pago.", variant: "destructive" });
      return undefined;
    }
    try {
      const docRef = await addDoc(collection(db, PAYMENTS_COLLECTION), newPaymentData);
      return { id: docRef.id, ...newPaymentData };
    } catch (error) {
      console.error("Error al añadir pago a Firestore (PaymentContext):", error);
      toast({ title: "Error al Registrar", description: "No se pudo registrar el pago.", variant: "destructive" });
      return undefined;
    }
  }, []);

  const updatePayment = useCallback(async (updatedPaymentData: PaymentRecord) => {
    if (!db) {
      console.error("Firestore no inicializado (PaymentContext).");
      toast({ title: "Error de Base de Datos", description: "No se pudo actualizar el pago.", variant: "destructive" });
      return;
    }
    try {
      const paymentDocRef = doc(db, PAYMENTS_COLLECTION, updatedPaymentData.id);
      await updateDoc(paymentDocRef, updatedPaymentData);
    } catch (error) {
      console.error("Error al actualizar pago en Firestore (PaymentContext):", error);
      toast({ title: "Error de Actualización", description: "No se pudo actualizar el pago.", variant: "destructive" });
    }
  }, []);

  const deletePayment = useCallback(async (paymentId: string) => {
    if (!db) {
      console.error("Firestore no inicializado (PaymentContext).");
      toast({ title: "Error de Base de Datos", description: "No se pudo eliminar el pago.", variant: "destructive" });
      return;
    }
    try {
      const paymentDocRef = doc(db, PAYMENTS_COLLECTION, paymentId);
      await deleteDoc(paymentDocRef);
    } catch (error) {
      console.error("Error al eliminar pago de Firestore (PaymentContext):", error);
      toast({ title: "Error de Eliminación", description: "No se pudo eliminar el pago.", variant: "destructive" });
    }
  }, []);

  const getPaymentsByMemberId = useCallback((memberId: string) => {
    return payments.filter(payment => payment.memberId === memberId);
  }, [payments]);

  return (
    <PaymentContext.Provider value={{ payments, addPayment, updatePayment, deletePayment, isLoading, getPaymentsByMemberId }}>
      {children}
    </PaymentContext.Provider>
  );
}
