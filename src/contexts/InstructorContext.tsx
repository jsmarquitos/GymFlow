
"use client";

import type { Instructor } from "@/types";
import { MOCK_INSTRUCTORS } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback, useRef } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, query, onSnapshot, addDoc, doc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { useAuth } from "@/hooks/useAuth"; 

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
  const { user, isLoading: authIsLoading } = useAuth();
  const hasSeeded = useRef(false);

  useEffect(() => {
    let unsubscribe = () => {};

    const setupListener = () => {
      if (!db) {
        console.error("Firestore no está inicializado. No se pueden cargar los instructores.");
        setInstructors([]);
        setIsLoading(false);
        return;
      }
      const instructorsCollectionRef = collection(db, INSTRUCTORS_COLLECTION);
      const q = query(instructorsCollectionRef);

      unsubscribe = onSnapshot(q, async (snapshot) => {
        if (snapshot.empty && MOCK_INSTRUCTORS.length > 0 && !hasSeeded.current) {
          hasSeeded.current = true;
          console.log('Colección de instructores vacía, poblando con datos mock...');
          const batch = writeBatch(db);
          MOCK_INSTRUCTORS.forEach(instructor => {
            const docRef = doc(db, INSTRUCTORS_COLLECTION, instructor.id || uuidv4());
            batch.set(docRef, instructor);
          });
          await batch.commit();
        } else {
          const fetchedInstructors = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Instructor));
          setInstructors(fetchedInstructors);
        }
        setIsLoading(false);
      }, (error) => {
        console.error("Error al obtener instructores de Firestore:", error);
        setInstructors([]);
        setIsLoading(false);
      });
    };

    if (!authIsLoading) {
      if (user && user.role === 'admin') {
        setIsLoading(true);
        setupListener();
      } else {
        setInstructors([]);
        setIsLoading(false);
      }
    } else {
      setIsLoading(true);
    }
    
    return () => unsubscribe();
  }, [user, authIsLoading]);

  const addInstructor = async (newInstructorData: Omit<Instructor, 'id'>) => {
    if (!db || !(user && user.role === 'admin')) { console.error("Firestore no inicializado o sin permisos de admin."); return; }
    try {
      const docRef = await addDoc(collection(db, INSTRUCTORS_COLLECTION), newInstructorData);
    } catch (error) {
      console.error("Error al añadir instructor a Firestore:", error);
    }
  };

  const updateInstructor = async (updatedInstructorData: Instructor) => {
    if (!db || !(user && user.role === 'admin')) { console.error("Firestore no inicializado o sin permisos de admin."); return; }
    try {
      const instructorDocRef = doc(db, INSTRUCTORS_COLLECTION, updatedInstructorData.id);
      await updateDoc(instructorDocRef, updatedInstructorData);
    } catch (error) {
      console.error("Error al actualizar instructor en Firestore:", error);
    }
  };

  const deleteInstructor = async (instructorId: string) => {
    if (!db || !(user && user.role === 'admin')) { console.error("Firestore no inicializado o sin permisos de admin."); return; }
    try {
      const instructorDocRef = doc(db, INSTRUCTORS_COLLECTION, instructorId);
      await deleteDoc(instructorDocRef);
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
