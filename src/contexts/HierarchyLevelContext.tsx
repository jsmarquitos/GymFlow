
"use client";

import type { HierarchyLevel } from "@/types";
import { MOCK_HIERARCHY_LEVELS } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback, useRef } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, query, onSnapshot, addDoc, doc, updateDoc, deleteDoc, writeBatch, orderBy } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { useAuth } from "@/hooks/useAuth"; 
import { toast } from "@/hooks/use-toast";

interface HierarchyLevelContextType {
  hierarchyLevels: HierarchyLevel[];
  addHierarchyLevel: (newLevel: Pick<HierarchyLevel, 'name' | 'description'>) => Promise<void>;
  updateHierarchyLevel: (levelId: string, dataToUpdate: Pick<HierarchyLevel, 'name' | 'description'>) => Promise<void>;
  updateHierarchyOrder: (orderedLevels: HierarchyLevel[]) => Promise<void>;
  deleteHierarchyLevel: (levelId: string) => Promise<void>;
  isLoading: boolean;
  getHierarchyLevelById: (levelId: string) => HierarchyLevel | undefined;
}

export const HierarchyLevelContext = createContext<HierarchyLevelContextType | undefined>(undefined);

const HIERARCHY_COLLECTION = 'hierarchyLevels';

export function HierarchyLevelProvider({ children }: { children: ReactNode }) {
  const [hierarchyLevels, setHierarchyLevels] = useState<HierarchyLevel[]>([]);
  const [isLoading, setIsLoading] = useState(true); 
  const { user, isLoading: authIsLoading } = useAuth(); 
  const hasSeeded = useRef(false);

  useEffect(() => {
    let unsubscribe = () => {};

    const setupListener = () => {
      if (!db) { 
        console.error("Firestore no está inicializado. No se pueden cargar los niveles de jerarquía."); 
        setHierarchyLevels([]); 
        setIsLoading(false); 
        return; 
      }
      const hierarchyCollectionRef = collection(db, HIERARCHY_COLLECTION);
      const q = query(hierarchyCollectionRef, orderBy('order', 'asc'));
      
      unsubscribe = onSnapshot(q, async (snapshot) => {
        if (snapshot.empty && MOCK_HIERARCHY_LEVELS.length > 0 && !hasSeeded.current) {
          hasSeeded.current = true;
          console.log('Colección de jerarquías vacía, poblando con datos mock...');
          const batch = writeBatch(db);
          MOCK_HIERARCHY_LEVELS.forEach(level => {
            const docRef = doc(db, HIERARCHY_COLLECTION, level.id || uuidv4());
            batch.set(docRef, level);
          });
          await batch.commit();
        } else {
          const fetchedLevels = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as HierarchyLevel));
          // Sorting is now handled by the Firestore query, but this is a good client-side fallback.
          fetchedLevels.sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity));
          setHierarchyLevels(fetchedLevels);
        }
        setIsLoading(false);
      }, (error) => {
        console.error("Error al obtener niveles de jerarquía de Firestore:", error);
        setHierarchyLevels([]); 
        setIsLoading(false);
      });
    };

    if (!authIsLoading) { 
      if (user && (user.role === 'admin' || user.role === 'reception')) { 
        setIsLoading(true); 
        setupListener();
      } else {
        setHierarchyLevels([]);
        setIsLoading(false);
      }
    } else {
      setIsLoading(true);
    }
    
    return () => unsubscribe();
  }, [user, authIsLoading]); 

  const addHierarchyLevel = useCallback(async (newLevelData: Pick<HierarchyLevel, 'name' | 'description'>) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const newOrder = hierarchyLevels.length;
      const dataToAdd: Omit<HierarchyLevel, 'id'> = { ...newLevelData, order: newOrder };
      await addDoc(collection(db, HIERARCHY_COLLECTION), dataToAdd);
    } catch (error) {
      console.error("Error al añadir nivel de jerarquía a Firestore:", error);
    }
  }, [hierarchyLevels.length]);

  const updateHierarchyLevel = useCallback(async (levelId: string, dataToUpdate: Pick<HierarchyLevel, 'name' | 'description'>) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const levelDocRef = doc(db, HIERARCHY_COLLECTION, levelId);
      await updateDoc(levelDocRef, dataToUpdate);
    } catch (error) {
      console.error("Error al actualizar nivel de jerarquía en Firestore:", error);
    }
  }, []);
  
  const updateHierarchyOrder = useCallback(async (orderedLevels: HierarchyLevel[]) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    const batch = writeBatch(db);
    orderedLevels.forEach((level, index) => {
        const docRef = doc(db, HIERARCHY_COLLECTION, level.id);
        batch.update(docRef, { order: index });
    });
    try {
        await batch.commit();
        // The onSnapshot listener will update the local state, no need to toast here to avoid duplicates
    } catch (error) {
        console.error("Error al actualizar el orden de las jerarquías:", error);
        toast({
            title: "Error al Guardar Orden",
            description: "No se pudo guardar el nuevo orden de las jerarquías.",
            variant: "destructive",
        });
    }
  }, []);

  const deleteHierarchyLevel = async (levelId: string) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const levelDocRef = doc(db, HIERARCHY_COLLECTION, levelId);
      await deleteDoc(levelDocRef);
    } catch (error) {
      console.error("Error al eliminar nivel de jerarquía de Firestore:", error);
    }
  };

  const getHierarchyLevelById = useCallback((levelId: string) => {
    return hierarchyLevels.find(level => level.id === levelId);
  }, [hierarchyLevels]);

  return (
    <HierarchyLevelContext.Provider value={{ hierarchyLevels, addHierarchyLevel, updateHierarchyLevel, deleteHierarchyLevel, updateHierarchyOrder, isLoading, getHierarchyLevelById }}>
      {children}
    </HierarchyLevelContext.Provider>
  );
}
