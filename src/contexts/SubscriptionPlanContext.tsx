
"use client";

import type { SubscriptionPlan } from "@/types";
import { MOCK_SUBSCRIPTION_PLANS } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, writeBatch, query, limit, onSnapshot } from 'firebase/firestore';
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

  useEffect(() => {
    let unsubscribe = () => {};

    const setupSubscriptionPlansListener = async () => {
      setIsLoading(true);
      if (!db) {
        console.error("[SubscriptionPlanContext] Firestore not initialized. Falling back to mocks.");
        const mockPlansWithBool = MOCK_SUBSCRIPTION_PLANS.map(p => ({...p, isFamilyPlan: p.isFamilyPlan === true }));
        setPlans(mockPlansWithBool);
        setIsLoading(false);
        return;
      }

      try {
        const plansCollectionRef = collection(db, PLANS_COLLECTION);
        // Check for emptiness and seed only if necessary, once.
        const initialCheckSnapshot = await getDocs(query(plansCollectionRef, limit(1)));

        if (initialCheckSnapshot.empty && MOCK_SUBSCRIPTION_PLANS.length > 0) {
          console.log('[SubscriptionPlanContext] Firestore collection empty, seeding mocks...');
          const batch = writeBatch(db);
          MOCK_SUBSCRIPTION_PLANS.forEach(plan => {
            // Ensure mock plans have IDs, or generate them if missing
            const planId = plan.id || uuidv4();
            const planData = { ...plan, id: planId, isFamilyPlan: plan.isFamilyPlan === true };
            const docRef = doc(db, PLANS_COLLECTION, planData.id);
            batch.set(docRef, planData);
          });
          await batch.commit();
          console.log('[SubscriptionPlanContext] Mocks seeded.');
          // The listener below will pick up the seeded data.
        }

        const q = query(plansCollectionRef);
        unsubscribe = onSnapshot(q, (snapshot) => {
          const fetchedPlans = snapshot.docs.map(d => ({
            id: d.id,
            ...d.data(),
            isFamilyPlan: d.data().isFamilyPlan === true
          } as SubscriptionPlan));
          setPlans(fetchedPlans);
          setIsLoading(false); // Set loading to false after first snapshot
        }, (error) => {
          console.error("[SubscriptionPlanContext] Error fetching/subscribing to plans:", error);
          const mockPlansOnError = MOCK_SUBSCRIPTION_PLANS.map(p => ({...p, isFamilyPlan: p.isFamilyPlan === true}));
          setPlans(mockPlansOnError); // Fallback to mocks on error
          setIsLoading(false);
        });

      } catch (error) {
        console.error("[SubscriptionPlanContext] Error in setupSubscriptionPlansListener:", error);
        const mockPlansOnError = MOCK_SUBSCRIPTION_PLANS.map(p => ({...p, isFamilyPlan: p.isFamilyPlan === true}));
        setPlans(mockPlansOnError);
        setIsLoading(false);
      }
    };

    setupSubscriptionPlansListener();

    return () => unsubscribe();
  }, []); // Effect runs once on mount

  const addPlan = async (newPlanData: Omit<SubscriptionPlan, 'id'>) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const planToAdd = { ...newPlanData, isFamilyPlan: newPlanData.isFamilyPlan === true };
      // Firestore will auto-generate an ID if one isn't provided.
      // The onSnapshot listener will update the local state.
      await addDoc(collection(db, PLANS_COLLECTION), planToAdd);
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
      // The onSnapshot listener will update the local state.
    } catch (error) {
      console.error("Error al actualizar plan en Firestore:", error);
    }
  };

  const deletePlan = async (planId: string) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const planDocRef = doc(db, PLANS_COLLECTION, planId);
      await deleteDoc(planDocRef);
      // The onSnapshot listener will update the local state.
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
