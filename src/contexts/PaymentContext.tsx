
"use client";

import type { PaymentRecord } from "@/types";
import { MOCK_PAYMENT_RECORDS } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, writeBatch, query, orderBy, limit } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';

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

  const fetchPayments = useCallback(async () => {
    setIsLoading(true);
    if (!db) { console.error("Firestore no está inicializado."); setPayments(MOCK_PAYMENT_RECORDS); setIsLoading(false); return; }
    try {
      const paymentsCollectionRef = collection(db, PAYMENTS_COLLECTION);
      const q = query(paymentsCollectionRef, limit(1));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        console.log('Colección de pagos vacía, poblando con datos mock...');
        const batch = writeBatch(db);
        MOCK_PAYMENT_RECORDS.forEach(payment => {
          const docRef = doc(db, PAYMENTS_COLLECTION, payment.id || uuidv4());
          batch.set(docRef, payment);
        });
        await batch.commit();
        setPayments(MOCK_PAYMENT_RECORDS.sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime()));
      } else {
        const allDocsQuery = query(paymentsCollectionRef, orderBy('paymentDate', 'desc'));
        const allDocsSnapshot = await getDocs(allDocsQuery);
        const fetchedPayments = allDocsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PaymentRecord));
        setPayments(fetchedPayments);
      }
    } catch (error) {
      console.error("Error al obtener pagos de Firestore:", error);
      setPayments(MOCK_PAYMENT_RECORDS.sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime()));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const addPayment = async (newPaymentData: Omit<PaymentRecord, 'id'>) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const docRef = await addDoc(collection(db, PAYMENTS_COLLECTION), newPaymentData);
      // Re-fetch or add to local state and sort
      await fetchPayments(); // Simplest way to ensure sorted order
    } catch (error) {
      console.error("Error al añadir pago a Firestore:", error);
    }
  };

  const updatePayment = async (updatedPaymentData: PaymentRecord) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const paymentDocRef = doc(db, PAYMENTS_COLLECTION, updatedPaymentData.id);
      await updateDoc(paymentDocRef, updatedPaymentData);
      await fetchPayments();
    } catch (error) {
      console.error("Error al actualizar pago en Firestore:", error);
    }
  };

  const deletePayment = async (paymentId: string) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const paymentDocRef = doc(db, PAYMENTS_COLLECTION, paymentId);
      await deleteDoc(paymentDocRef);
      await fetchPayments();
    } catch (error) {
      console.error("Error al eliminar pago de Firestore:", error);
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
