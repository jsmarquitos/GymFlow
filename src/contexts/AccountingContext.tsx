
"use client";

import type { AccountingEntry } from "@/types";
import { MOCK_ACCOUNTING_ENTRIES } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback, useRef } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, query, orderBy, onSnapshot, addDoc, doc, updateDoc, deleteDoc, writeBatch, where, getDocs, limit } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast"; 

interface AccountingContextType {
  entries: AccountingEntry[];
  addAccountingEntry: (newEntry: Omit<AccountingEntry, 'id'>) => Promise<void>;
  updateAccountingEntry: (updatedEntry: AccountingEntry) => Promise<void>;
  deleteAccountingEntry: (entryId: string) => Promise<void>;
  deleteAccountingEntryByPaymentId: (paymentId: string) => Promise<void>;
  updateAccountingEntryByPaymentId: (paymentId: string, updatedData: Partial<Omit<AccountingEntry, 'id' | 'relatedPaymentId'>>) => Promise<void>;
  isLoading: boolean;
  getEntryById: (entryId: string) => AccountingEntry | undefined;
  getEntryByInvoiceNumber: (invoiceNumber: string) => AccountingEntry | undefined;
}

export const AccountingContext = createContext<AccountingContextType | undefined>(undefined);

const ACCOUNTING_COLLECTION = 'accountingEntries';

export function AccountingProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<AccountingEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user, isLoading: authIsLoading } = useAuth();
  const hasSeeded = useRef(false);

  useEffect(() => {
    let unsubscribe = () => {};

    const loadAccountingEntries = async () => {
      if (!db) { 
        console.error("Firestore no está inicializado (AccountingContext)."); 
        setEntries([]); 
        setIsLoading(false);
        return; 
      }
      
      const accountingCollectionRef = collection(db, ACCOUNTING_COLLECTION);

      try {
        const initialCheckQuery = query(accountingCollectionRef, limit(1));
        const initialSnapshot = await getDocs(initialCheckQuery);
        if (initialSnapshot.empty && MOCK_ACCOUNTING_ENTRIES.length > 0 && !hasSeeded.current) {
          hasSeeded.current = true;
          console.log('[AccountingContext] Firestore collection empty, seeding mocks...');
          const batch = writeBatch(db);
          MOCK_ACCOUNTING_ENTRIES.forEach(entry => {
            const entryId = entry.id || uuidv4();
            const docRef = doc(db, ACCOUNTING_COLLECTION, entryId);
            batch.set(docRef, { ...entry, id: entryId });
          });
          await batch.commit();
        }
      } catch (e) {
        console.error("Error during accounting seed:", e);
      }

      const q = query(accountingCollectionRef, orderBy('date', 'desc'), limit(1000));
      
      unsubscribe = onSnapshot(q, (querySnapshot) => {
        const fetchedEntries = querySnapshot.docs.map(doc => ({ 
          id: doc.id, 
          ...doc.data() 
        } as AccountingEntry));
        setEntries(fetchedEntries);
        setIsLoading(false);
      }, (error) => {
        console.error("Error al obtener movimientos contables de Firestore (AccountingContext):", error);
        setEntries([]); 
        setIsLoading(false);
      });
    };

    if (!authIsLoading) {
      if (user && (user.role === 'admin' || user.role === 'reception')) {
        setIsLoading(true);
        loadAccountingEntries();
      } else {
        setEntries([]);
        setIsLoading(false);
      }
    } else {
      setIsLoading(true);
    }

    return () => unsubscribe();
  }, [user, authIsLoading]);

  const addAccountingEntry = useCallback(async (newEntryData: Omit<AccountingEntry, 'id'>) => {
    if (!db) { 
      toast({ title: "Error", description: "No hay conexión con la base de datos.", variant: "destructive" });
      return; 
    }
    try {
      const entryToSave = {
        date: newEntryData.date,
        type: newEntryData.type,
        category: newEntryData.category,
        description: newEntryData.description,
        amount: newEntryData.amount,
        memberId: newEntryData.memberId ?? null,
        memberName: newEntryData.memberName ?? null,
        relatedPaymentId: newEntryData.relatedPaymentId ?? null,
        supplier: newEntryData.supplier ?? null,
        invoiceNumber: newEntryData.invoiceNumber ?? null,
        notes: newEntryData.notes ?? null,
      };
      await addDoc(collection(db, ACCOUNTING_COLLECTION), entryToSave);
    } catch (error) {
      console.error("[AccountingContext] Error adding accounting entry:", error);
    }
  }, []); 

  const updateAccountingEntry = useCallback(async (updatedEntryData: AccountingEntry) => {
    if (!db) return;
    try {
      const { id, ...data } = updatedEntryData; 
      const dataToUpdate = {
        date: data.date,
        type: data.type,
        category: data.category,
        description: data.description,
        amount: data.amount,
        memberId: data.memberId ?? null,
        memberName: data.memberName ?? null,
        relatedPaymentId: data.relatedPaymentId ?? null,
        supplier: data.supplier ?? null,
        invoiceNumber: data.invoiceNumber ?? null,
        notes: data.notes ?? null,
      };
      const entryDocRef = doc(db, ACCOUNTING_COLLECTION, id);
      await updateDoc(entryDocRef, dataToUpdate);
    } catch (error) {
      console.error("Error al actualizar asiento contable:", error);
    }
  }, []);

  const deleteAccountingEntry = useCallback(async (entryId: string) => {
    if (!db) return;
    try {
      const entryDocRef = doc(db, ACCOUNTING_COLLECTION, entryId);
      await deleteDoc(entryDocRef);
    } catch (error) {
      console.error("Error al eliminar asiento contable:", error);
    }
  }, []);

  const deleteAccountingEntryByPaymentId = useCallback(async (paymentId: string) => {
    if (!db) return;
    try {
      const q = query(collection(db, ACCOUNTING_COLLECTION), where('relatedPaymentId', '==', paymentId), limit(1));
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) {
        await deleteDoc(querySnapshot.docs[0].ref);
      }
    } catch (error) {
      console.error("Error al eliminar asiento contable por pago:", error);
    }
  }, []);

  const updateAccountingEntryByPaymentId = useCallback(async (paymentId: string, updatedData: Partial<Omit<AccountingEntry, 'id' | 'relatedPaymentId'>>) => {
    if (!db) return;
    try {
      const q = query(collection(db, ACCOUNTING_COLLECTION), where('relatedPaymentId', '==', paymentId), limit(1));
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) {
        const sanitizedData: any = { ...updatedData };
        Object.keys(sanitizedData).forEach(key => {
          if (sanitizedData[key] === undefined) sanitizedData[key] = null;
        });
        await updateDoc(querySnapshot.docs[0].ref, sanitizedData);
      }
    } catch (error) {
      console.error("Error al actualizar asiento contable por pago:", error);
    }
  }, []);

  const getEntryById = useCallback((entryId: string) => {
    return entries.find(entry => entry.id === entryId);
  }, [entries]);

  const getEntryByInvoiceNumber = useCallback((invoiceNumber: string) => {
    if (!invoiceNumber) return undefined;
    return entries.find(entry => entry.invoiceNumber === invoiceNumber);
  }, [entries]);

  return (
    <AccountingContext.Provider value={{ entries, addAccountingEntry, updateAccountingEntry, deleteAccountingEntry, isLoading, getEntryById, getEntryByInvoiceNumber, deleteAccountingEntryByPaymentId, updateAccountingEntryByPaymentId }}>
      {children}
    </AccountingContext.Provider>
  );
}
