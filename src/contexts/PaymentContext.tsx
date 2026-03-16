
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
      if (!db) {
        console.error("Firestore no está inicializado (PaymentContext).");
        setPayments([]);
        setIsLoading(false);
        return;
      }
      setIsLoading(true);

      const paymentsCollectionRef = collection(db, PAYMENTS_COLLECTION);

      try {
        const initialCheckQuery = query(paymentsCollectionRef, limit(1));
        const initialSnapshot = await getDocs(initialCheckQuery);
        if (initialSnapshot.empty && MOCK_PAYMENT_RECORDS.length > 0) {
          console.log('[PaymentContext] Firestore collection empty, seeding mock payments...');
          const batch = writeBatch(db);
          MOCK_PAYMENT_RECORDS.forEach(payment => {
            const paymentId = payment.id || uuidv4();
            const docRef = doc(db, PAYMENTS_COLLECTION, paymentId);
            batch.set(docRef, cleanData({ ...payment, id: paymentId }));
          });
          await batch.commit();
        }
      } catch(e) {
        console.error("Error during initial payment check/seed:", e);
      }

      const q = query(paymentsCollectionRef, orderBy('paymentDate', 'desc'), limit(1000));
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
        initializeAndListen();
      } else {
        setPayments([]);
        setIsLoading(false);
      }
    }

    return () => unsubscribe();
  }, [user, authIsLoading]);

  const addPayment = useCallback(async (newPaymentData: Omit<PaymentRecord, 'id'>): Promise<PaymentRecord | undefined> => {
    if (!db) {
      console.error("Firestore no está inicializado (PaymentContext).");
      toast({ title: "Error de Base de Datos", description: "No se pudo registrar el pago.", variant: "destructive" });
      return undefined;
    }
    try {
      const paymentToSave = cleanData({
        memberId: newPaymentData.memberId,
        memberName: newPaymentData.memberName,
        paymentDate: newPaymentData.paymentDate,
        amount: newPaymentData.amount,
        paymentMethod: newPaymentData.paymentMethod,
        coveredPeriodStart: newPaymentData.coveredPeriodStart,
        coveredPeriodEnd: newPaymentData.coveredPeriodEnd,
        status: newPaymentData.status,
        notes: newPaymentData.notes, 
        createdAt: serverTimestamp(),
      });
      
      const docRef = await addDoc(collection(db, PAYMENTS_COLLECTION), paymentToSave);
      return { id: docRef.id, ...newPaymentData, createdAt: new Date() } as PaymentRecord; 
    } catch (error: any) {
      console.error("Error al añadir pago a Firestore (PaymentContext):", error);
      toast({ title: "Error al Registrar", description: `Ocurrió un error: ${error.message || 'Error desconocido'}`, variant: "destructive" });
      return undefined;
    }
  }, []);

  const updatePayment = useCallback(async (updatedPaymentData: PaymentRecord) => {
    if (!db) {
      console.error("Firestore no está inicializado (PaymentContext).");
      toast({ title: "Error de Base de Datos", description: "No se pudo actualizar el pago.", variant: "destructive" });
      return;
    }
    try {
      const { id, createdAt, ...data } = updatedPaymentData;
      const paymentToUpdate = cleanData({
        memberId: data.memberId,
        memberName: data.memberName,
        paymentDate: data.paymentDate,
        amount: data.amount,
        paymentMethod: data.paymentMethod,
        coveredPeriodStart: data.coveredPeriodStart,
        coveredPeriodEnd: data.coveredPeriodEnd,
        status: data.status,
        notes: data.notes,
      });
      const paymentDocRef = doc(db, PAYMENTS_COLLECTION, id);
      await updateDoc(paymentDocRef, paymentToUpdate);
    } catch (error) {
      console.error("Error al actualizar pago en Firestore (PaymentContext):", error);
      toast({ title: "Error de Actualización", description: "No se pudo actualizar el pago.", variant: "destructive" });
    }
  }, []);

  const deletePayment = useCallback(async (paymentId: string) => {
    if (!db) {
      console.error("Firestore no está inicializado (PaymentContext).");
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
