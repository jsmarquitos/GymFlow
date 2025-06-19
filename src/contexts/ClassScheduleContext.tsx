
"use client";

import type { ClassSchedule } from "@/types";
import { MOCK_CLASS_SCHEDULES } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, writeBatch, query, limit, runTransaction } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { useAuth } from "@/hooks/useAuth"; // Import useAuth to check role for updates

interface ClassScheduleContextType {
  classes: ClassSchedule[];
  addClass: (newClass: Omit<ClassSchedule, 'id'>) => Promise<void>;
  updateClass: (updatedClass: ClassSchedule) => Promise<void>;
  deleteClass: (classId: string) => Promise<void>;
  isLoading: boolean;
  updateClassSlots: (classId: string, newAvailableSlots: number) => Promise<boolean>; // Return boolean for success
}

export const ClassScheduleContext = createContext<ClassScheduleContextType | undefined>(undefined);

const CLASSES_COLLECTION = 'classes';

export function ClassScheduleProvider({ children }: { children: ReactNode }) {
  const [classes, setClasses] = useState<ClassSchedule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth(); // Get user for role checks

  const fetchClasses = useCallback(async () => {
    setIsLoading(true);
    if (!db) { 
      console.error("Firestore no está inicializado. No se pueden cargar las clases."); 
      setClasses([]);
      setIsLoading(false); 
      return; 
    }
    try {
      const classesCollectionRef = collection(db, CLASSES_COLLECTION);
      const q = query(classesCollectionRef, limit(1));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty && MOCK_CLASS_SCHEDULES.length > 0) {
        console.log('Colección de clases vacía, poblando con datos mock...');
        const batch = writeBatch(db);
        MOCK_CLASS_SCHEDULES.forEach(cs => {
          const docRef = doc(db, CLASSES_COLLECTION, cs.id || uuidv4());
          batch.set(docRef, cs);
        });
        await batch.commit();
        setClasses(MOCK_CLASS_SCHEDULES);
      } else {
        const allDocsSnapshot = await getDocs(classesCollectionRef);
        const fetchedClasses = allDocsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ClassSchedule));
        setClasses(fetchedClasses);
      }
    } catch (error) {
      console.error("Error al obtener clases de Firestore:", error);
      setClasses([]);
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  const addClass = async (newClassData: Omit<ClassSchedule, 'id'>) => {
    if (!db || !user || user.role !== 'admin') { 
      console.error("Firestore no inicializado o sin permisos de admin."); return; 
    }
    try {
      const docRef = await addDoc(collection(db, CLASSES_COLLECTION), newClassData);
      setClasses(prevClasses => [...prevClasses, { ...newClassData, id: docRef.id }]);
    } catch (error) {
      console.error("Error al añadir clase a Firestore:", error);
    }
  };

  const updateClass = async (updatedClassData: ClassSchedule) => {
    if (!db || !user || user.role !== 'admin') {
       console.error("Firestore no inicializado o sin permisos de admin para actualización completa."); return; 
    }
    try {
      const classDocRef = doc(db, CLASSES_COLLECTION, updatedClassData.id);
      await updateDoc(classDocRef, updatedClassData);
      setClasses(prevClasses => prevClasses.map(c => c.id === updatedClassData.id ? updatedClassData : c));
    } catch (error) {
      console.error("Error al actualizar clase en Firestore:", error);
    }
  };

  const deleteClass = async (classId: string) => {
    if (!db || !user || user.role !== 'admin') { 
      console.error("Firestore no inicializado o sin permisos de admin."); return; 
    }
    try {
      const classDocRef = doc(db, CLASSES_COLLECTION, classId);
      await deleteDoc(classDocRef);
      setClasses(prevClasses => prevClasses.filter(c => c.id !== classId));
    } catch (error) {
      console.error("Error al eliminar clase de Firestore:", error);
    }
  };

  const updateClassSlots = async (classId: string, newAvailableSlots: number): Promise<boolean> => {
    if (!db) { console.error("Firestore no inicializado."); return false; }
    if (!user || user.role !== 'member') { // Only members can book this way
      console.warn("updateClassSlots: Intento de reserva por usuario no miembro o no autenticado.");
      return false;
    }
    
    try {
      const classDocRef = doc(db, CLASSES_COLLECTION, classId);
      // Firestore rules will enforce that newAvailableSlots is currentSlots - 1
      // and >= 0 for members.
      await updateDoc(classDocRef, { availableSlots: newAvailableSlots });
      
      // Optimistically update local state
      setClasses(prevClasses => prevClasses.map(c => 
        c.id === classId ? { ...c, availableSlots: newAvailableSlots } : c
      ));
      return true;
    } catch (error) {
      console.error("Error al actualizar cupos de clase en Firestore:", error);
      // Potentially revert optimistic update if needed, or show error to user
      return false;
    }
  };

  return (
    <ClassScheduleContext.Provider value={{ classes, addClass, updateClass, deleteClass, isLoading, updateClassSlots }}>
      {children}
    </ClassScheduleContext.Provider>
  );
}
