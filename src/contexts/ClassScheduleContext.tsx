
"use client";

import type { ClassSchedule } from "@/types";
import { MOCK_CLASS_SCHEDULES } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, writeBatch, query, limit as firestoreQueryLimit, onSnapshot } from 'firebase/firestore'; // Added onSnapshot
import { v4 as uuidv4 } from 'uuid';
import { useAuth } from "@/hooks/useAuth";

interface ClassScheduleContextType {
  classes: ClassSchedule[];
  addClass: (newClass: Omit<ClassSchedule, 'id'>) => Promise<void>;
  updateClass: (updatedClass: ClassSchedule) => Promise<void>;
  deleteClass: (classId: string) => Promise<void>;
  isLoading: boolean;
  updateClassSlots: (classId: string, newAvailableSlots: number) => Promise<boolean>;
}

export const ClassScheduleContext = createContext<ClassScheduleContextType | undefined>(undefined);

const CLASSES_COLLECTION = 'classes';

export function ClassScheduleProvider({ children }: { children: ReactNode }) {
  const [classes, setClasses] = useState<ClassSchedule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    setIsLoading(true);
    if (!db) {
      console.error("Firestore no está inicializado. No se pueden cargar las clases.");
      setClasses(MOCK_CLASS_SCHEDULES); // Fallback to mocks
      setIsLoading(false);
      return;
    }

    const classesCollectionRef = collection(db, CLASSES_COLLECTION);
    
    const unsubscribe = onSnapshot(query(classesCollectionRef), async (snapshot) => {
      if (snapshot.empty && MOCK_CLASS_SCHEDULES.length > 0) {
        // Check if this is the first load and collection is truly empty
        // This seeding logic might run multiple times if not careful,
        // ideally seeding is done once or via a script.
        // For this prototype, we'll check if classes state is also empty to avoid reseeding on every empty snapshot.
        if (classes.length === 0) { 
            console.log('Colección de clases vacía, poblando con datos mock...');
            const batch = writeBatch(db);
            MOCK_CLASS_SCHEDULES.forEach(cs => {
              const docRef = doc(db, CLASSES_COLLECTION, cs.id || uuidv4());
              batch.set(docRef, cs);
            });
            try {
                await batch.commit();
                // Snapshot listener will pick up the changes
            } catch (seedError) {
                console.error("Error al sembrar clases mock:", seedError);
                setClasses(MOCK_CLASS_SCHEDULES); // Fallback if seeding fails
            }
        }
      } else {
        const fetchedClasses = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ClassSchedule));
        setClasses(fetchedClasses);
      }
      setIsLoading(false);
    }, (error) => {
      console.error("Error al obtener clases de Firestore (onSnapshot):", error);
      setClasses(MOCK_CLASS_SCHEDULES); // Fallback to mocks
      setIsLoading(false);
    });

    return () => unsubscribe(); // Cleanup listener on component unmount
  }, []); // classes dependency removed to avoid re-running seed logic unnecessarily

  const addClass = async (newClassData: Omit<ClassSchedule, 'id'>) => {
    if (!db || !user || user.role !== 'admin') {
      console.error("Firestore no inicializado o sin permisos de admin."); return;
    }
    try {
      // The onSnapshot listener will update the local state.
      await addDoc(collection(db, CLASSES_COLLECTION), newClassData);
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
      // The onSnapshot listener will update the local state.
      await updateDoc(classDocRef, updatedClassData);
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
      // The onSnapshot listener will update the local state.
      await deleteDoc(classDocRef);
    } catch (error) {
      console.error("Error al eliminar clase de Firestore:", error);
    }
  };

  const updateClassSlots = async (classId: string, newAvailableSlots: number): Promise<boolean> => {
    if (!db) { console.error("Firestore no inicializado."); return false; }
    if (!user || user.role !== 'member') {
      console.warn("updateClassSlots: Intento de reserva por usuario no miembro o no autenticado.");
      return false;
    }
    
    try {
      const classDocRef = doc(db, CLASSES_COLLECTION, classId);
      // Firestore rules will enforce that newAvailableSlots is currentSlots - 1
      // and >= 0 for members.
      // The onSnapshot listener will update the local state.
      await updateDoc(classDocRef, { availableSlots: newAvailableSlots });
      return true;
    } catch (error: any) {
      console.error("Error al actualizar cupos de clase en Firestore:", error.message, error.code, error.details);
      return false;
    }
  };

  return (
    <ClassScheduleContext.Provider value={{ classes, addClass, updateClass, deleteClass, isLoading, updateClassSlots }}>
      {children}
    </ClassScheduleContext.Provider>
  );
}
