
"use client";

import type { PaymentRecord, TransactionType, IncomeCategory } from "@/types";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, query, orderBy, onSnapshot, addDoc, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { useAuth } from "@/hooks/useAuth";
import { useAccounting } from "@/hooks/useAccounting"; // Import useAccounting

interface PaymentContextType {
  payments: PaymentRecord[];
  addPayment: (newPayment: Omit<PaymentRecord, 'id' | 'memberName'>, memberName: string) => Promise<void>; // Added memberName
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
  const { addAccountingEntry } = useAccounting(); // Get addAccountingEntry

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
      if ((user && user.role === 'admin') || !user) {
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

  const addPayment = useCallback(async (newPaymentData: Omit<PaymentRecord, 'id' | 'memberName'>, memberName: string) => {
    if (!db) { console.error("Firestore no inicializado (PaymentContext)."); return; }
    
    const paymentToSave: Omit<PaymentRecord, 'id'> = {
      ...newPaymentData,
      memberName: memberName, // Ensure memberName is part of the data saved
    };

    try {
      const docRef = await addDoc(collection(db, PAYMENTS_COLLECTION), paymentToSave);
      // Payment successfully added, now create accounting entry
      const accountingEntryData = {
        date: paymentToSave.paymentDate, // Already in YYYY-MM-DD
        type: 'Ingreso' as TransactionType,
        category: 'Cuota de Membresía' as IncomeCategory,
        description: `Pago cuota de ${paymentToSave.memberName}`,
        amount: paymentToSave.amount,
        memberId: paymentToSave.memberId,
        memberName: paymentToSave.memberName,
        relatedPaymentId: docRef.id,
        notes: `Registro automático por pago de cuota. ${paymentToSave.notes || ''}`.trim(),
        supplier: null, // Ensure all optional fields are explicitly set
        invoiceNumber: null,
      };
      await addAccountingEntry(accountingEntryData);
      console.log(`Accounting entry created for payment ${docRef.id}`);
      // onSnapshot will update local state for payments
    } catch (error) {
      console.error("Error al añadir pago y/o entrada contable a Firestore (PaymentContext):", error);
    }
  }, [addAccountingEntry]); // Added addAccountingEntry to dependency array

  const updatePayment = useCallback(async (updatedPaymentData: PaymentRecord) => {
    if (!db) { console.error("Firestore no inicializado (PaymentContext)."); return; }
    try {
      const paymentDocRef = doc(db, PAYMENTS_COLLECTION, updatedPaymentData.id);
      await updateDoc(paymentDocRef, updatedPaymentData);
      // onSnapshot will update local state
    } catch (error) {
      console.error("Error al actualizar pago en Firestore (PaymentContext):", error);
    }
  }, []);

  const deletePayment = useCallback(async (paymentId: string) => {
    if (!db) { console.error("Firestore no inicializado (PaymentContext)."); return; }
    try {
      // Consider also deleting or voiding the related accounting entry if business logic requires.
      // For now, just deleting the payment.
      const paymentDocRef = doc(db, PAYMENTS_COLLECTION, paymentId);
      await deleteDoc(paymentDocRef);
      // onSnapshot will update local state
    } catch (error) {
      console.error("Error al eliminar pago de Firestore (PaymentContext):", error);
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
