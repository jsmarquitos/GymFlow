
"use client";

import type { HierarchyLevel } from "@/types";
import { MOCK_HIERARCHY_LEVELS } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback, useRef } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, query, onSnapshot, addDoc, doc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { useAuth } from "@/hooks/useAuth"; 

interface HierarchyLevelContextType {
  hierarchyLevels: HierarchyLevel[];
  addHierarchyLevel: (newLevel: Omit<HierarchyLevel, 'id'>) => Promise<void>;
  updateHierarchyLevel: (updatedLevel: HierarchyLevel) => Promise<void>;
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
      const q = query(hierarchyCollectionRef);
      
      unsubscribe = onSnapshot(q, async (snapshot) => {
        if (snapshot.empty && !hasSeeded.current) {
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

  const addHierarchyLevel = async (newLevelData: Omit<HierarchyLevel, 'id'>) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const docRef = await addDoc(collection(db, HIERARCHY_COLLECTION), newLevelData);
      setHierarchyLevels(prevLevels => [...prevLevels, { ...newLevelData, id: docRef.id }]);
    } catch (error) {
      console.error("Error al añadir nivel de jerarquía a Firestore:", error);
    }
  };

  const updateHierarchyLevel = async (updatedLevelData: HierarchyLevel) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const levelDocRef = doc(db, HIERARCHY_COLLECTION, updatedLevelData.id);
      await updateDoc(levelDocRef, updatedLevelData);
      setHierarchyLevels(prevLevels => prevLevels.map(level => level.id === updatedLevelData.id ? updatedLevelData : level));
    } catch (error) {
      console.error("Error al actualizar nivel de jerarquía en Firestore:", error);
    }
  };

  const deleteHierarchyLevel = async (levelId: string) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const levelDocRef = doc(db, HIERARCHY_COLLECTION, levelId);
      await deleteDoc(levelDocRef);
      setHierarchyLevels(prevLevels => prevLevels.filter(level => level.id !== levelId));
    } catch (error) {
      console.error("Error al eliminar nivel de jerarquía de Firestore:", error);
    }
  };

  const getHierarchyLevelById = useCallback((levelId: string) => {
    return hierarchyLevels.find(level => level.id === levelId);
  }, [hierarchyLevels]);

  return (
    <HierarchyLevelContext.Provider value={{ hierarchyLevels, addHierarchyLevel, updateHierarchyLevel, deleteHierarchyLevel, isLoading, getHierarchyLevelById }}>
      {children}
    </HierarchyLevelContext.Provider>
  );
}
