
"use client";

import type { PaymentRecord } from "@/types";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, query, orderBy, onSnapshot, addDoc, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { useAuth } from "@/hooks/useAuth";

interface PaymentContextType {
  payments: PaymentRecord[];
  addPayment: (newPayment: Omit<PaymentRecord, 'id'>) => Promise<void>;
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
      // setIsLoading(true); // isLoading is set to true initially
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
        setIsLoading(false); // Set loading false after first data or update
      }, (error) => {
        console.error("Error al obtener pagos de Firestore (PaymentContext):", error);
        setPayments([]); 
        setIsLoading(false);
      });
    };

    if (!authIsLoading) {
      if ((user && user.role === 'admin') || !user) {
        setIsLoading(true); // Set loading true before starting listener
        loadPayments();
      } else {
        setPayments([]);
        setIsLoading(false);
      }
    } else {
      setIsLoading(true); // Reflect auth loading state
    }

    return () => unsubscribe();
  }, [user, authIsLoading]);

  const addPayment = async (newPaymentData: Omit<PaymentRecord, 'id'>) => {
    if (!db) { console.error("Firestore no inicializado (PaymentContext)."); return; }
    try {
      await addDoc(collection(db, PAYMENTS_COLLECTION), newPaymentData);
      // No need to manually update state, onSnapshot will handle it.
    } catch (error) {
      console.error("Error al añadir pago a Firestore (PaymentContext):", error);
    }
  };

  const updatePayment = async (updatedPaymentData: PaymentRecord) => {
    if (!db) { console.error("Firestore no inicializado (PaymentContext)."); return; }
    try {
      const paymentDocRef = doc(db, PAYMENTS_COLLECTION, updatedPaymentData.id);
      await updateDoc(paymentDocRef, updatedPaymentData);
      // No need to manually update state, onSnapshot will handle it.
    } catch (error) {
      console.error("Error al actualizar pago en Firestore (PaymentContext):", error);
    }
  };

  const deletePayment = async (paymentId: string) => {
    if (!db) { console.error("Firestore no inicializado (PaymentContext)."); return; }
    try {
      const paymentDocRef = doc(db, PAYMENTS_COLLECTION, paymentId);
      await deleteDoc(paymentDocRef);
      // No need to manually update state, onSnapshot will handle it.
    } catch (error) {
      console.error("Error al eliminar pago de Firestore (PaymentContext):", error);
    }
  };

  const getPaymentsByMemberId = useCallback((memberId: string) => {
    return payments.filter(payment => payment.memberId === memberId);
  }, [payments]);

  return (
    <PaymentContext.Provider value={{ payments, addPayment, updatePayment, deletePayment, isLoading, getPaymentsByMemberId }}>
      {children}
    </PaymentContext.Provider>
  );
}
