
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
  deleteHierarchyLevel: (levelId: string) => Promise<void>;
  updateHierarchyOrder: (orderedIds: string[]) => Promise<void>;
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
      const newOrder = hierarchyLevels.length > 0 ? Math.max(...hierarchyLevels.map(l => l.order)) + 10 : 10;
      const dataWithOrder = { ...newLevelData, order: newOrder };
      await addDoc(collection(db, HIERARCHY_COLLECTION), dataWithOrder);
    } catch (error) {
      console.error("Error al añadir nivel de jerarquía a Firestore:", error);
    }
  }, [hierarchyLevels]);

  const updateHierarchyLevel = useCallback(async (levelId: string, dataToUpdate: Pick<HierarchyLevel, 'name' | 'description'>) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const levelDocRef = doc(db, HIERARCHY_COLLECTION, levelId);
      await updateDoc(levelDocRef, dataToUpdate);
    } catch (error) {
      console.error("Error al actualizar nivel de jerarquía en Firestore:", error);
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

  const updateHierarchyOrder = useCallback(async (orderedIds: string[]) => {
    if (!db) { 
        toast({ title: "Error", description: "No se pudo conectar a la base de datos.", variant: "destructive"});
        return; 
    }
    const batch = writeBatch(db);
    orderedIds.forEach((id, index) => {
      const docRef = doc(db, HIERARCHY_COLLECTION, id);
      batch.update(docRef, { order: (index + 1) * 10 });
    });
    try {
        await batch.commit();
        toast({ title: "Orden Actualizado", description: "El nuevo orden de las jerarquías ha sido guardado."});
    } catch (error) {
        console.error("Error al actualizar el orden de jerarquías:", error);
        toast({ title: "Error al Guardar", description: "No se pudo guardar el nuevo orden.", variant: "destructive"});
    }
  }, []);

  const getHierarchyLevelById = useCallback((levelId: string) => {
    return hierarchyLevels.find(level => level.id === levelId);
  }, [hierarchyLevels]);

  return (
    <HierarchyLevelContext.Provider value={{ hierarchyLevels, addHierarchyLevel, updateHierarchyLevel, deleteHierarchyLevel, isLoading, getHierarchyLevelById, updateHierarchyOrder }}>
      {children}
    </HierarchyLevelContext.Provider>
  );
}
