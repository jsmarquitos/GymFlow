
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
  getPlanById: (planId: string | null) => SubscriptionPlan | undefined;
}

export const SubscriptionPlanContext = createContext<SubscriptionPlanContextType | undefined>(undefined);

const PLANS_COLLECTION = 'subscriptionPlans';

export function SubscriptionPlanProvider({ children }: { children: ReactNode }) {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchPlans = useCallback(async () => {
    setIsLoading(true);
    // console.log("[SubscriptionPlanContext] Starting fetchPlans. isLoading:", true); // DEBUG
    if (!db) {
      console.error("[SubscriptionPlanContext] Firestore not initialized. Falling back to mocks.");
      const mockPlansWithBool = MOCK_SUBSCRIPTION_PLANS.map(p => ({...p, isFamilyPlan: p.isFamilyPlan === true }));
      setPlans(mockPlansWithBool);
      // console.log('[SubscriptionPlanContext] Mocks set due to no DB:', JSON.stringify(mockPlansWithBool, null, 2)); // DEBUG
      setIsLoading(false);
      return;
    }
    try {
      // console.log("[SubscriptionPlanContext] Fetching plans from Firestore..."); // DEBUG
      const plansCollectionRef = collection(db, PLANS_COLLECTION);
      const querySnapshot = await getDocs(query(plansCollectionRef, limit(1)));

      if (querySnapshot.empty && MOCK_SUBSCRIPTION_PLANS.length > 0) {
        // console.log('[SubscriptionPlanContext] Firestore collection empty, seeding mocks...'); // DEBUG
        const batch = writeBatch(db);
        MOCK_SUBSCRIPTION_PLANS.forEach(plan => {
          const planData = { ...plan, isFamilyPlan: plan.isFamilyPlan === true };
          const docRef = doc(db, PLANS_COLLECTION, plan.id || uuidv4());
          batch.set(docRef, planData);
        });
        await batch.commit();
        const mockPlansWithBool = MOCK_SUBSCRIPTION_PLANS.map(p => ({...p, isFamilyPlan: p.isFamilyPlan === true}));
        setPlans(mockPlansWithBool);
        // console.log('[SubscriptionPlanContext] Mocks seeded and set:', JSON.stringify(mockPlansWithBool, null, 2)); // DEBUG
      } else {
        const allDocsSnapshot = await getDocs(plansCollectionRef);
        const fetchedPlans = allDocsSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            isFamilyPlan: doc.data().isFamilyPlan === true
        } as SubscriptionPlan));
        setPlans(fetchedPlans);
        // console.log('[SubscriptionPlanContext] Fetched plans from Firestore set:', JSON.stringify(fetchedPlans, null, 2)); // DEBUG
      }
    } catch (error) {
      console.error("[SubscriptionPlanContext] Error fetching/seeding plans:", error);
      const mockPlansOnError = MOCK_SUBSCRIPTION_PLANS.map(p => ({...p, isFamilyPlan: p.isFamilyPlan === true}));
      setPlans(mockPlansOnError);
      // console.log('[SubscriptionPlanContext] Error fallback, mocks set:', JSON.stringify(mockPlansOnError, null, 2)); // DEBUG
    } finally {
      setIsLoading(false);
      // console.log("[SubscriptionPlanContext] fetchPlans finished. isLoading:", false); // DEBUG
    }
  }, []);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const addPlan = async (newPlanData: Omit<SubscriptionPlan, 'id'>) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const planToAdd = { ...newPlanData, isFamilyPlan: newPlanData.isFamilyPlan === true };
      const docRef = await addDoc(collection(db, PLANS_COLLECTION), planToAdd);
      setPlans(prevPlans => [...prevPlans, { ...planToAdd, id: docRef.id }]);
    } catch (error) {
      console.error("Error al añadir plan a Firestore:", error);
    }
  };

  const updatePlan = async (updatedPlanData: SubscriptionPlan) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const planToUpdate = { ...updatedPlanData, isFamilyPlan: updatedPlanData.isFamilyPlan === true };
      const planDocRef = doc(db, PLANS_COLLECTION, planToUpdate.id);
      await updateDoc(planDocRef, planToUpdate);
      setPlans(prevPlans => prevPlans.map(p => p.id === planToUpdate.id ? planToUpdate : p));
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

  const getPlanById = useCallback((planId: string | null) => {
    if (!planId) return undefined;
    return plans.find(p => p.id === planId);
  }, [plans]);

  return (
    <SubscriptionPlanContext.Provider value={{ plans, addPlan, updatePlan, deletePlan, isLoading, getPlanById }}>
      {children}
    </SubscriptionPlanContext.Provider>
  );
}
