
"use client";

import type { Instructor } from "@/types";
import { MOCK_INSTRUCTORS } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, writeBatch, query, limit } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';

interface InstructorContextType {
  instructors: Instructor[];
  addInstructor: (newInstructor: Omit<Instructor, 'id'>) => Promise<void>;
  updateInstructor: (updatedInstructor: Instructor) => Promise<void>;
  deleteInstructor: (instructorId: string) => Promise<void>;
  isLoading: boolean;
  getInstructorById: (instructorId: string) => Instructor | undefined;
}

export const InstructorContext = createContext<InstructorContextType | undefined>(undefined);

const INSTRUCTORS_COLLECTION = 'instructors';

export function InstructorProvider({ children }: { children: ReactNode }) {
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchInstructors = useCallback(async () => {
    setIsLoading(true);
    if (!db) { 
      console.error("Firestore no está inicializado. No se pueden cargar los instructores."); 
      setInstructors([]); // Establecer a vacío si no hay DB
      setIsLoading(false); 
      return; 
    }
    try {
      const instructorsCollectionRef = collection(db, INSTRUCTORS_COLLECTION);
      const q = query(instructorsCollectionRef, limit(1));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        console.log('Colección de instructores vacía, poblando con datos mock...');
        const batch = writeBatch(db);
        MOCK_INSTRUCTORS.forEach(instructor => {
          const docRef = doc(db, INSTRUCTORS_COLLECTION, instructor.id || uuidv4());
          batch.set(docRef, instructor);
        });
        await batch.commit();
        setInstructors(MOCK_INSTRUCTORS); // Establecer con mocks después de sembrar
      } else {
        const allDocsSnapshot = await getDocs(instructorsCollectionRef);
        const fetchedInstructors = allDocsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Instructor));
        setInstructors(fetchedInstructors);
      }
    } catch (error) {
      console.error("Error al obtener instructores de Firestore:", error);
      setInstructors([]); // Establecer a vacío en caso de error
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInstructors();
  }, [fetchInstructors]);

  const addInstructor = async (newInstructorData: Omit<Instructor, 'id'>) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const docRef = await addDoc(collection(db, INSTRUCTORS_COLLECTION), newInstructorData);
      setInstructors(prevInstructors => [...prevInstructors, { ...newInstructorData, id: docRef.id }]);
    } catch (error) {
      console.error("Error al añadir instructor a Firestore:", error);
    }
  };

  const updateInstructor = async (updatedInstructorData: Instructor) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const instructorDocRef = doc(db, INSTRUCTORS_COLLECTION, updatedInstructorData.id);
      await updateDoc(instructorDocRef, updatedInstructorData);
      setInstructors(prevInstructors => prevInstructors.map(i => i.id === updatedInstructorData.id ? updatedInstructorData : i));
    } catch (error) {
      console.error("Error al actualizar instructor en Firestore:", error);
    }
  };

  const deleteInstructor = async (instructorId: string) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const instructorDocRef = doc(db, INSTRUCTORS_COLLECTION, instructorId);
      await deleteDoc(instructorDocRef);
      setInstructors(prevInstructors => prevInstructors.filter(i => i.id !== instructorId));
    } catch (error) {
      console.error("Error al eliminar instructor de Firestore:", error);
    }
  };

  const getInstructorById = useCallback((instructorId: string) => {
    return instructors.find(i => i.id === instructorId);
  }, [instructors]);

  return (
    <InstructorContext.Provider value={{ instructors, addInstructor, updateInstructor, deleteInstructor, isLoading, getInstructorById }}>
      {children}
    </InstructorContext.Provider>
  );
}
