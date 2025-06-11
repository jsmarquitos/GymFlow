
"use client";

import type { SubscriptionPlan } from "@/types";
import { MOCK_SUBSCRIPTION_PLANS } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, writeBatch, query, limit } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid'; 

interface SubscriptionPlanContextType {
  plans: SubscriptionPlan[];
  addPlan: (newPlan: Omit<SubscriptionPlan, 'id'>) => Promise<void>;
  updatePlan: (updatedPlan: SubscriptionPlan) => Promise<void>;
  deletePlan: (planId: string) => Promise<void>;
  isLoading: boolean;
}

export const SubscriptionPlanContext = createContext<SubscriptionPlanContextType | undefined>(undefined);

const PLANS_COLLECTION = 'subscriptionPlans';

export function SubscriptionPlanProvider({ children }: { children: ReactNode }) {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchPlans = useCallback(async () => {
    setIsLoading(true);
    if (!db) {
      console.error("Firestore no está inicializado. No se pueden cargar los planes.");
      setPlans([]); // Establecer a vacío si no hay DB
      setIsLoading(false);
      return;
    }
    try {
      const plansCollectionRef = collection(db, PLANS_COLLECTION);
      const querySnapshot = await getDocs(query(plansCollectionRef, limit(1))); 

      if (querySnapshot.empty) {
        console.log('Colección de planes vacía, poblando con datos mock...');
        const batch = writeBatch(db);
        MOCK_SUBSCRIPTION_PLANS.forEach(plan => {
          const docRef = doc(db, PLANS_COLLECTION, plan.id || uuidv4()); 
          batch.set(docRef, plan);
        });
        await batch.commit();
        setPlans(MOCK_SUBSCRIPTION_PLANS); // Establecer con mocks después de sembrar
      } else {
        const allDocsSnapshot = await getDocs(plansCollectionRef);
        const fetchedPlans = allDocsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SubscriptionPlan));
        setPlans(fetchedPlans);
      }
    } catch (error) {
      console.error("Error al obtener planes de Firestore:", error);
      setPlans([]); // Establecer a vacío en caso de error
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const addPlan = async (newPlanData: Omit<SubscriptionPlan, 'id'>) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const docRef = await addDoc(collection(db, PLANS_COLLECTION), newPlanData);
      setPlans(prevPlans => [...prevPlans, { ...newPlanData, id: docRef.id }]);
    } catch (error) {
      console.error("Error al añadir plan a Firestore:", error);
    }
  };

  const updatePlan = async (updatedPlanData: SubscriptionPlan) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const planDocRef = doc(db, PLANS_COLLECTION, updatedPlanData.id);
      await updateDoc(planDocRef, updatedPlanData);
      setPlans(prevPlans => prevPlans.map(p => p.id === updatedPlanData.id ? updatedPlanData : p));
    } catch (error) {
      console.error("Error al actualizar plan en Firestore:", error);
    }
  };

  const deletePlan = async (planId: string) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const planDocRef = doc(db, PLANS_COLLECTION, planId);
      await deleteDoc(planDocRef);
      setPlans(prevPlans => prevPlans.filter(p => p.id !== planId));
    } catch (error) {
      console.error("Error al eliminar plan de Firestore:", error);
    }
  };

  return (
    <SubscriptionPlanContext.Provider value={{ plans, addPlan, updatePlan, deletePlan, isLoading }}>
      {children}
    </SubscriptionPlanContext.Provider>
  );
}
