
"use client";

import type { PaymentRecord, TransactionType, IncomeCategory } from "@/types";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, query, orderBy, onSnapshot, addDoc, doc, updateDoc, deleteDoc, where, getDocs, writeBatch, limit } from 'firebase/firestore';
import { useAuth } from "@/hooks/useAuth";
import { useAccounting } from "@/hooks/useAccounting"; 
import { toast } from "@/hooks/use-toast";

interface PaymentContextType {
  payments: PaymentRecord[];
  addPayment: (newPayment: Omit<PaymentRecord, 'id' | 'memberName'>, memberName: string) => Promise<void>; 
  updatePayment: (updatedPayment: PaymentRecord) => Promise<void>;
  deletePayment: (paymentId: string) => Promise<void>;
  isLoading: boolean;
  getPaymentsByMemberId: (memberId: string) => PaymentRecord[];
}

export const PaymentContext = createContext<PaymentContextType | undefined>(undefined);

const PAYMENTS_COLLECTION = 'payments';
const ACCOUNTING_COLLECTION = 'accountingEntries';

export function PaymentProvider({ children }: { children: ReactNode }) {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user, isLoading: authIsLoading } = useAuth();
  const { addAccountingEntry } = useAccounting(); 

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

  const addPayment = useCallback(async (newPaymentData: Omit<PaymentRecord, 'id' | 'memberName'>, memberName: string) => {
    if (!db) { console.error("Firestore no inicializado (PaymentContext)."); return; }
    
    const paymentToSave: Omit<PaymentRecord, 'id'> = {
      ...newPaymentData,
      memberName: memberName, 
    };

    try {
      const docRef = await addDoc(collection(db, PAYMENTS_COLLECTION), paymentToSave);
      const accountingEntryData = {
        date: paymentToSave.paymentDate, 
        type: 'Ingreso' as TransactionType,
        category: 'Cuota de Membresía' as IncomeCategory,
        description: `Pago cuota de ${paymentToSave.memberName}`,
        amount: paymentToSave.amount,
        memberId: paymentToSave.memberId,
        memberName: paymentToSave.memberName,
        relatedPaymentId: docRef.id,
        notes: `Registro automático por pago de cuota. ${paymentToSave.notes || ''}`.trim(),
        supplier: null, 
        invoiceNumber: null,
      };
      await addAccountingEntry(accountingEntryData);
    } catch (error) {
      console.error("Error al añadir pago y/o entrada contable a Firestore (PaymentContext):", error);
      toast({ title: "Error al Registrar", description: "No se pudo registrar el pago y su asiento contable.", variant: "destructive" });
    }
  }, [addAccountingEntry]); 

  const updatePayment = useCallback(async (updatedPaymentData: PaymentRecord) => {
    if (!db) { 
        console.error("Firestore no inicializado (PaymentContext)."); 
        toast({ title: "Error de Base de Datos", description: "No se pudo actualizar el pago.", variant: "destructive" });
        return; 
    }
    try {
        const batch = writeBatch(db);
        
        const paymentDocRef = doc(db, PAYMENTS_COLLECTION, updatedPaymentData.id);
        batch.update(paymentDocRef, updatedPaymentData);

        const accountingQuery = query(collection(db, ACCOUNTING_COLLECTION), where('relatedPaymentId', '==', updatedPaymentData.id), limit(1));
        const accountingSnapshot = await getDocs(accountingQuery);

        if (!accountingSnapshot.empty) {
            const accountingDocRef = accountingSnapshot.docs[0].ref;
            const updatedAccountingData = {
                date: updatedPaymentData.paymentDate,
                amount: updatedPaymentData.amount,
                description: `Pago cuota de ${updatedPaymentData.memberName}`,
                notes: `Registro automático por pago de cuota. ${updatedPaymentData.notes || ''}`.trim(),
                memberId: updatedPaymentData.memberId,
                memberName: updatedPaymentData.memberName,
            };
            batch.update(accountingDocRef, updatedAccountingData);
        } else {
            console.warn(`[PaymentContext] No se encontró entrada contable para el pago ${updatedPaymentData.id}. Se creará una nueva.`);
            await addAccountingEntry({
                date: updatedPaymentData.paymentDate, 
                type: 'Ingreso' as TransactionType,
                category: 'Cuota de Membresía' as IncomeCategory,
                description: `Pago cuota de ${updatedPaymentData.memberName}`,
                amount: updatedPaymentData.amount,
                memberId: updatedPaymentData.memberId,
                memberName: updatedPaymentData.memberName,
                relatedPaymentId: updatedPaymentData.id,
                notes: `Registro automático por pago de cuota. ${updatedPaymentData.notes || ''}`.trim(),
            });
        }
        
        await batch.commit();

    } catch (error) {
        console.error("Error al actualizar pago y/o entrada contable en Firestore (PaymentContext):", error);
        toast({ title: "Error de Actualización", description: "No se pudo actualizar el pago y su registro contable.", variant: "destructive" });
    }
  }, [addAccountingEntry]);

  const deletePayment = useCallback(async (paymentId: string) => {
    if (!db) { 
        console.error("Firestore no inicializado (PaymentContext).");
        toast({ title: "Error de Base de Datos", description: "No se pudo eliminar el pago.", variant: "destructive" });
        return;
    }
    try {
        const batch = writeBatch(db);

        const paymentDocRef = doc(db, PAYMENTS_COLLECTION, paymentId);
        batch.delete(paymentDocRef);

        const accountingQuery = query(collection(db, ACCOUNTING_COLLECTION), where('relatedPaymentId', '==', paymentId), limit(1));
        const accountingSnapshot = await getDocs(accountingQuery);

        if (!accountingSnapshot.empty) {
            const accountingDocRef = accountingSnapshot.docs[0].ref;
            batch.delete(accountingDocRef);
        } else {
            console.warn(`[PaymentContext] No se encontró entrada contable para eliminar junto al pago ${paymentId}.`);
        }

        await batch.commit();
        
    } catch (error) {
        console.error("Error al eliminar pago y/o entrada contable de Firestore (PaymentContext):", error);
        toast({ title: "Error de Eliminación", description: "No se pudo eliminar el pago y su registro contable.", variant: "destructive" });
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
