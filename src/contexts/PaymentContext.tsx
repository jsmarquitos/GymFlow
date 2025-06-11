
"use client";

import type { PaymentRecord } from "@/types";
import { MOCK_PAYMENT_RECORDS } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, writeBatch, query, orderBy, limit } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { useAuth } from "@/hooks/useAuth"; // Import useAuth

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
  const [isLoading, setIsLoading] = useState(true); // Start true
  const { user, isLoading: authIsLoading } = useAuth(); // Get user and auth loading state

  const fetchPayments = useCallback(async () => {
    if (!db) { 
      console.error("Firestore no está inicializado (PaymentContext). No se pueden cargar los pagos."); 
      setPayments([]); 
      setIsLoading(false); 
      return; 
    }
    try {
      const paymentsCollectionRef = collection(db, PAYMENTS_COLLECTION);
      const q = query(paymentsCollectionRef, limit(1));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        console.log('Colección de pagos vacía (PaymentContext), poblando con datos mock...');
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
      console.error("Error al obtener pagos de Firestore (PaymentContext):", error);
      setPayments([]); 
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authIsLoading) { // Wait for auth to resolve
      if (user && user.role === 'admin') { // Only fetch if admin user is confirmed
        setIsLoading(true); // Explicitly set loading before fetch
        fetchPayments();
      } else {
        // Not an admin or no user, so clear payments and stop loading
        setPayments([]);
        setIsLoading(false);
      }
    }
    // If authIsLoading is true, isLoading (for payments) remains true
  }, [user, authIsLoading, fetchPayments]); // Depend on user and authIsLoading

  const addPayment = async (newPaymentData: Omit<PaymentRecord, 'id'>) => {
    if (!db) { console.error("Firestore no inicializado (PaymentContext)."); return; }
    try {
      // No need to call fetchPayments() here if Firestore listeners are set up or if UI updates optimistically/manually
      // For now, keeping it simple: add to DB, then update local state by re-fetching or adding manually.
      // Let's add manually to local state for responsiveness, assuming `memberName` is correctly passed.
      const docRef = await addDoc(collection(db, PAYMENTS_COLLECTION), newPaymentData);
      // To ensure correct sorting and avoid full re-fetch, insert and sort:
      const newFullPayment = { ...newPaymentData, id: docRef.id };
      setPayments(prevPayments => 
        [...prevPayments, newFullPayment].sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime())
      );
      // Or, if fetchPayments() is quick and preferred for consistency:
      // await fetchPayments(); 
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
      // Or: await fetchPayments();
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
      // No need to re-sort here as it's a filter operation.
      // Or: await fetchPayments();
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
