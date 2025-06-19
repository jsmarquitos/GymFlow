
"use client";

import type { ClassSchedule, ClassBooking } from "@/types"; // Import ClassBooking
import { MOCK_CLASS_SCHEDULES } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db, serverTimestamp } from '@/lib/firebaseConfig'; // Import serverTimestamp
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, writeBatch, query, limit as firestoreQueryLimit, onSnapshot, runTransaction, arrayUnion } from 'firebase/firestore'; // Added onSnapshot, runTransaction, arrayUnion
import { v4 as uuidv4 } from 'uuid';
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";

interface ClassScheduleContextType {
  classes: ClassSchedule[];
  addClass: (newClass: Omit<ClassSchedule, 'id'>) => Promise<void>;
  updateClass: (updatedClass: ClassSchedule) => Promise<void>;
  deleteClass: (classId: string) => Promise<void>;
  isLoading: boolean;
  updateClassSlots: (classId: string, classToBook: ClassSchedule) => Promise<boolean>; // Modified signature
}

export const ClassScheduleContext = createContext<ClassScheduleContextType | undefined>(undefined);

const CLASSES_COLLECTION = 'classes';
const CLASS_BOOKINGS_COLLECTION = 'classBookings';

export function ClassScheduleProvider({ children }: { children: ReactNode }) {
  const [classes, setClasses] = useState<ClassSchedule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth(); // user role check can be done here or in component

  useEffect(() => {
    setIsLoading(true);
    if (!db) {
      console.error("Firestore no está inicializado. No se pueden cargar las clases.");
      setClasses(MOCK_CLASS_SCHEDULES);
      setIsLoading(false);
      return;
    }

    const classesCollectionRef = collection(db, CLASSES_COLLECTION);
    
    const unsubscribe = onSnapshot(query(classesCollectionRef), async (snapshot) => {
      if (snapshot.empty && MOCK_CLASS_SCHEDULES.length > 0) {
        if (classes.length === 0) { 
            console.log('Colección de clases vacía, poblando con datos mock...');
            const batch = writeBatch(db);
            MOCK_CLASS_SCHEDULES.forEach(cs => {
              const docRef = doc(db, CLASSES_COLLECTION, cs.id || uuidv4());
              batch.set(docRef, cs);
            });
            try {
                await batch.commit();
            } catch (seedError) {
                console.error("Error al sembrar clases mock:", seedError);
                setClasses(MOCK_CLASS_SCHEDULES);
            }
        }
      } else {
        const fetchedClasses = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ClassSchedule));
        setClasses(fetchedClasses);
      }
      setIsLoading(false);
    }, (error) => {
      console.error("Error al obtener clases de Firestore (onSnapshot):", error);
      setClasses(MOCK_CLASS_SCHEDULES);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const addClass = async (newClassData: Omit<ClassSchedule, 'id'>) => {
    if (!db || !user || user.role !== 'admin') {
      console.error("Firestore no inicializado o sin permisos de admin."); return;
    }
    try {
      await addDoc(collection(db, CLASSES_COLLECTION), { ...newClassData, bookedByMemberIds: [] }); // Initialize bookedByMemberIds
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
      await updateDoc(classDocRef, { ...updatedClassData, bookedByMemberIds: updatedClassData.bookedByMemberIds || [] });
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
    } catch (error) {
      console.error("Error al eliminar clase de Firestore:", error);
    }
  };

  const updateClassSlots = async (classId: string, classToBook: ClassSchedule): Promise<boolean> => {
    if (!db) { console.error("Firestore no inicializado."); return false; }
    if (!user || user.role !== 'member' || !user.memberId || !user.name) {
      console.warn("updateClassSlots: Intento de reserva por usuario no miembro, no autenticado, o sin memberId/name.");
      toast({ title: "Error de Usuario", description: "Tu cuenta de miembro no está completamente configurada para reservas.", variant: "destructive"});
      return false;
    }
    
    const classDocRef = doc(db, CLASSES_COLLECTION, classId);
    const bookingDocRef = doc(collection(db, CLASS_BOOKINGS_COLLECTION)); // Auto-generate ID

    try {
      await runTransaction(db, async (transaction) => {
        const classSnapshot = await transaction.get(classDocRef);
        if (!classSnapshot.exists()) {
          throw new Error("La clase no existe.");
        }
        const currentClassData = classSnapshot.data() as ClassSchedule;
        if (currentClassData.availableSlots <= 0) {
          throw new Error("No quedan cupos disponibles para esta clase.");
        }

        // Check if user is already booked (optional, but good for UX)
        // This would ideally query the classBookings collection or check bookedByMemberIds
        // For simplicity in this step, we'll assume not booked.

        const newAvailableSlots = currentClassData.availableSlots - 1;
        transaction.update(classDocRef, { 
          availableSlots: newAvailableSlots,
          bookedByMemberIds: arrayUnion(user.memberId) // Add memberId to list
        });

        const bookingData: ClassBooking = {
          classId: classId,
          className: classToBook.name, 
          userId: user.id, 
          memberId: user.memberId!,
          memberName: user.name!,
          bookingTime: serverTimestamp()
        };
        transaction.set(bookingDocRef, bookingData);
      });
      console.log(`Reserva para ${user.name} en ${classToBook.name} exitosa. Cupos actualizados y registro de reserva creado.`);
      return true; // Transaction successful
    } catch (error: any) {
      console.error("Error en la transacción de reserva de clase:", error.message, error.code, error.details);
      toast({
          title: "Error en Reserva (Contexto)",
          description: error.message || "No se pudo completar la reserva en este momento.",
          variant: "destructive",
      });
      return false; // Transaction failed
    }
  };


  return (
    <ClassScheduleContext.Provider value={{ classes, addClass, updateClass, deleteClass, isLoading, updateClassSlots }}>
      {children}
    </ClassScheduleContext.Provider>
  );
}
