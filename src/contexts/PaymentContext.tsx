
"use client";

import type { PaymentRecord } from "@/types";
// MOCK_PAYMENT_RECORDS is no longer used for automatic seeding
// import { MOCK_PAYMENT_RECORDS } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, query, orderBy } from 'firebase/firestore';
// import { v4 as uuidv4 } from 'uuid'; // No longer needed for seeding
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

  const fetchPayments = useCallback(async () => {
    // setIsLoading(true); // Handled by the useEffect that calls this
    if (!db) { 
      console.error("Firestore no está inicializado (PaymentContext). No se pueden cargar los pagos."); 
      setPayments([]); 
      setIsLoading(false); // Ensure loading is false if db isn't there
      return; 
    }
    try {
      const paymentsCollectionRef = collection(db, PAYMENTS_COLLECTION);
      // Removed the logic that checks if the collection is empty and seeds MOCK_PAYMENT_RECORDS.
      // Now it will only fetch existing payments.
      const allDocsQuery = query(paymentsCollectionRef, orderBy('paymentDate', 'desc'));
      const allDocsSnapshot = await getDocs(allDocsQuery);
      const fetchedPayments = allDocsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PaymentRecord));
      setPayments(fetchedPayments);
      
    } catch (error) {
      console.error("Error al obtener pagos de Firestore (PaymentContext):", error);
      setPayments([]); 
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authIsLoading) { // Wait for auth to resolve
      if ((user && user.role === 'admin') || !user) { // Fetch if admin or if no user (for check-in)
        setIsLoading(true); 
        fetchPayments();
      } else {
        // For logged-in non-admin users, clear payments and stop loading,
        // as they don't have a payments view and check-in logic relies on !user state.
        setPayments([]);
        setIsLoading(false);
      }
    }
  }, [user, authIsLoading, fetchPayments]);

  const addPayment = async (newPaymentData: Omit<PaymentRecord, 'id'>) => {
    if (!db) { console.error("Firestore no inicializado (PaymentContext)."); return; }
    try {
      const docRef = await addDoc(collection(db, PAYMENTS_COLLECTION), newPaymentData);
      const newFullPayment = { ...newPaymentData, id: docRef.id };
      setPayments(prevPayments => 
        [...prevPayments, newFullPayment].sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime())
      );
    } catch (error) {
      console.error("Error al añadir pago a Firestore (PaymentContext):", error);
    }
  };

  const updatePayment = async (updatedPaymentData: PaymentRecord) => {
    if (!db) { console.error("Firestore no inicializado (PaymentContext)."); return; }
    try {
      const paymentDocRef = doc(db, PAYMENTS_COLLECTION, updatedPaymentData.id);
      await updateDoc(paymentDocRef, updatedPaymentData);
      setPayments(prevPayments => 
        prevPayments.map(p => p.id === updatedPaymentData.id ? updatedPaymentData : p)
                    .sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime())
      );
    } catch (error) {
      console.error("Error al actualizar pago en Firestore (PaymentContext):", error);
    }
  };

  const deletePayment = async (paymentId: string) => {
    if (!db) { console.error("Firestore no inicializado (PaymentContext)."); return; }
    try {
      const paymentDocRef = doc(db, PAYMENTS_COLLECTION, paymentId);
      await deleteDoc(paymentDocRef);
      setPayments(prevPayments => prevPayments.filter(p => p.id !== paymentId));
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
