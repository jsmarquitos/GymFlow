
"use client";

import type { AccountingEntry } from "@/types";
import { MOCK_ACCOUNTING_ENTRIES } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, query, orderBy, onSnapshot, addDoc, doc, updateDoc, deleteDoc, writeBatch, limit as firestoreQueryLimit, getDocs } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast"; 

interface AccountingContextType {
  entries: AccountingEntry[];
  addAccountingEntry: (newEntry: Omit<AccountingEntry, 'id'>) => Promise<void>;
  updateAccountingEntry: (updatedEntry: AccountingEntry) => Promise<void>;
  deleteAccountingEntry: (entryId: string) => Promise<void>;
  isLoading: boolean;
  getEntryById: (entryId: string) => AccountingEntry | undefined;
  getEntryByInvoiceNumber: (invoiceNumber: string) => AccountingEntry | undefined; // Nueva función
}

export const AccountingContext = createContext<AccountingContextType | undefined>(undefined);

const ACCOUNTING_COLLECTION = 'accountingEntries';

export function AccountingProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<AccountingEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user, isLoading: authIsLoading } = useAuth();

  useEffect(() => {
    let unsubscribe = () => {};

    const loadAccountingEntries = async () => {
      if (!db) { 
        console.error("Firestore no está inicializado (AccountingContext)."); 
        setEntries([]); 
        setIsLoading(false);
        return; 
      }
      
      try {
        const accountingCollectionRef = collection(db, ACCOUNTING_COLLECTION);
        const initialCheckSnapshot = await getDocs(query(accountingCollectionRef, firestoreQueryLimit(1)));
        if (initialCheckSnapshot.empty && MOCK_ACCOUNTING_ENTRIES.length > 0) {
          console.log('[AccountingContext] Firestore collection empty, seeding mocks...');
          const batch = writeBatch(db);
          MOCK_ACCOUNTING_ENTRIES.forEach(entry => {
            const entryId = entry.id || uuidv4();
            const docRef = doc(db, ACCOUNTING_COLLECTION, entryId);
            batch.set(docRef, { ...entry, id: entryId });
          });
          await batch.commit();
          console.log('[AccountingContext] Mocks seeded.');
        }

        const q = query(accountingCollectionRef, orderBy('date', 'desc'));
        unsubscribe = onSnapshot(q, (querySnapshot) => {
          const fetchedEntries = querySnapshot.docs.map(doc => ({ 
            id: doc.id, 
            ...doc.data() 
          } as AccountingEntry));
          setEntries(fetchedEntries);
          setIsLoading(false); 
        }, (error) => {
          console.error("Error al obtener movimientos contables de Firestore (AccountingContext):", error);
          setEntries(MOCK_ACCOUNTING_ENTRIES); 
          setIsLoading(false);
        });

      } catch (error) {
        console.error("[AccountingContext] Error in loadAccountingEntries:", error);
        setEntries(MOCK_ACCOUNTING_ENTRIES);
        setIsLoading(false);
      }
    };

    if (!authIsLoading) {
      if (user && user.role === 'admin') {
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
      console.error("Firestore no inicializado (AccountingContext)."); 
      toast({
        title: "Error de Base de Datos",
        description: "No se pudo conectar con Firestore para añadir el movimiento contable.",
        variant: "destructive",
      });
      return; 
    }
    try {
      const entryToSave: Omit<AccountingEntry, 'id'> = {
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
      console.error("[AccountingContext] Error al añadir movimiento contable a Firestore:", error);
      toast({ 
        title: "Error Contable",
        description: "No se pudo registrar el movimiento en la contabilidad. Revisa la consola para más detalles.",
        variant: "destructive",
      });
    }
  }, []); 

  const updateAccountingEntry = useCallback(async (updatedEntryData: AccountingEntry) => {
    if (!db) { 
      console.error("Firestore no inicializado (AccountingContext)."); 
      toast({
        title: "Error de Base de Datos",
        description: "No se pudo conectar con Firestore para actualizar el movimiento contable.",
        variant: "destructive",
      });
      return;
    }
    try {
      const entryDocRef = doc(db, ACCOUNTING_COLLECTION, updatedEntryData.id);
      const { id, ...dataToUpdate } = updatedEntryData; 
      
      const updatePayload = {
        date: dataToUpdate.date,
        type: dataToUpdate.type,
        category: dataToUpdate.category,
        description: dataToUpdate.description,
        amount: dataToUpdate.amount,
        memberId: dataToUpdate.memberId ?? null,
        memberName: dataToUpdate.memberName ?? null,
        relatedPaymentId: dataToUpdate.relatedPaymentId ?? null,
        supplier: dataToUpdate.supplier ?? null,
        invoiceNumber: dataToUpdate.invoiceNumber ?? null,
        notes: dataToUpdate.notes ?? null,
      };
      await updateDoc(entryDocRef, updatePayload);
    } catch (error) {
      console.error("Error al actualizar movimiento contable en Firestore (AccountingContext):", error);
      toast({
        title: "Error al Actualizar",
        description: "No se pudo actualizar el movimiento contable.",
        variant: "destructive",
      });
    }
  }, []);

  const deleteAccountingEntry = useCallback(async (entryId: string) => {
    if (!db) { 
      console.error("Firestore no inicializado (AccountingContext)."); 
      toast({
        title: "Error de Base de Datos",
        description: "No se pudo conectar con Firestore para eliminar el movimiento contable.",
        variant: "destructive",
      });
      return;
    }
    try {
      const entryDocRef = doc(db, ACCOUNTING_COLLECTION, entryId);
      await deleteDoc(entryDocRef);
    } catch (error) {
      console.error("Error al eliminar movimiento contable de Firestore (AccountingContext):", error);
      toast({
        title: "Error al Eliminar",
        description: "No se pudo eliminar el movimiento contable.",
        variant: "destructive",
      });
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
    <AccountingContext.Provider value={{ entries, addAccountingEntry, updateAccountingEntry, deleteAccountingEntry, isLoading, getEntryById, getEntryByInvoiceNumber }}>
      {children}
    </AccountingContext.Provider>
  );
}
