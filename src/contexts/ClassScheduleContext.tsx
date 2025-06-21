
"use client";

import type { ClassSchedule, ClassBooking } from "@/types"; // Import ClassBooking
import { MOCK_CLASS_SCHEDULES } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback, useRef } from 'react';
import { db, serverTimestamp } from '@/lib/firebaseConfig'; // Import serverTimestamp
import { collection, addDoc, doc, updateDoc, deleteDoc, writeBatch, query, onSnapshot, runTransaction } from 'firebase/firestore';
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
  const classesRef = useRef(classes); // Create a ref to hold the latest classes state
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth(); // user role check can be done here or in component
  const hasSeeded = useRef(false); // Ref to prevent re-seeding

  // Keep the ref in sync with the state
  useEffect(() => {
    classesRef.current = classes;
  }, [classes]);

  useEffect(() => {
    setIsLoading(true);
    if (!db) {
      console.error("[ClassScheduleContext] Firestore no está inicializado. No se pueden cargar las clases.");
      setClasses(MOCK_CLASS_SCHEDULES);
      setIsLoading(false);
      return;
    }

    const classesCollectionRef = collection(db, CLASSES_COLLECTION);
    
    const unsubscribe = onSnapshot(query(classesCollectionRef), async (snapshot) => {
      if (snapshot.empty && MOCK_CLASS_SCHEDULES.length > 0 && !hasSeeded.current) {
        hasSeeded.current = true; // Set flag immediately to prevent race conditions
        console.log('[ClassScheduleContext] Colección de clases vacía, poblando con datos mock...');
        const batch = writeBatch(db);
        MOCK_CLASS_SCHEDULES.forEach(cs => {
          const docRef = doc(db, CLASSES_COLLECTION, cs.id || uuidv4());
          batch.set(docRef, cs);
        });
        try {
            await batch.commit();
            // The listener will be re-triggered by the commit, so no need to set state here.
        } catch (seedError) {
            console.error("Error al sembrar clases mock:", seedError);
            setClasses(MOCK_CLASS_SCHEDULES); // Fallback on seed error
            setIsLoading(false);
        }
      } else {
        const fetchedClasses = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ClassSchedule));
        setClasses(fetchedClasses);
        setIsLoading(false);
      }
    }, (error) => {
      console.error("Error al obtener clases de Firestore (onSnapshot):", error);
      setClasses(MOCK_CLASS_SCHEDULES);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []); // Empty dependency array is correct for a one-time listener setup

  const addClass = useCallback(async (newClassData: Omit<ClassSchedule, 'id'>) => {
    if (!db || !user || (user.role !== 'admin' && user.role !== 'reception')) {
      console.error("[ClassScheduleContext addClass] Firestore no inicializado o sin permisos de admin/recepción."); return;
    }
    try {
      await addDoc(collection(db, CLASSES_COLLECTION), { ...newClassData, bookedByMemberIds: newClassData.bookedByMemberIds || [] });
    } catch (error) {
      console.error("[ClassScheduleContext addClass] Error al añadir clase a Firestore:", error);
    }
  }, [user]);

  const updateClass = useCallback(async (updatedClassData: ClassSchedule) => {
    if (!db) {
      console.error("[ClassScheduleContext updateClass] Error: Firestore DB not initialized.");
      toast({ title: "Error de Sistema", description: "La base de datos no está disponible para actualizar la clase.", variant: "destructive" });
      return;
    }
    if (!user || (user.role !== 'admin' && user.role !== 'reception')) {
      console.error(`[ClassScheduleContext updateClass] Error: User role is '${user?.role || 'null'}', not 'admin' or 'reception'. Permission denied for update.`);
      toast({ title: "Permiso Denegado", description: "No tienes permisos para actualizar esta clase.", variant: "destructive" });
      throw new Error("Permission denied for updateClass.");
    }
    
    try {
      const { id, ...dataToUpdate } = updatedClassData;
      const classDocRef = doc(db, CLASSES_COLLECTION, id);
      await updateDoc(classDocRef, {
        ...dataToUpdate,
        bookedByMemberIds: dataToUpdate.bookedByMemberIds || [],
      });
      console.log("[ClassScheduleContext updateClass] Firestore update successful for class:", id);
    } catch (error) {
      console.error("[ClassScheduleContext updateClass] Error al actualizar clase en Firestore:", error);
      toast({ title: "Error de Actualización", description: "No se pudo guardar los cambios de la clase en la base de datos.", variant: "destructive" });
      // Rethrow error so the calling function knows it failed
      throw error;
    }
  }, [user]);

  const deleteClass = useCallback(async (classId: string) => {
    if (!db || !user || (user.role !== 'admin' && user.role !== 'reception')) {
      console.error("[ClassScheduleContext deleteClass] Firestore no inicializado o sin permisos de admin/recepción."); return;
    }
    try {
      const classDocRef = doc(db, CLASSES_COLLECTION, classId);
      await deleteDoc(classDocRef);
    } catch (error) {
      console.error("[ClassScheduleContext deleteClass] Error al eliminar clase de Firestore:", error);
    }
  }, [user]);

  const updateClassSlots = async (classId: string, classToBook: ClassSchedule): Promise<boolean> => {
    if (!db) { console.error("Firestore no inicializado."); return false; }
    if (!user || user.role !== 'member' || !user.memberId || !user.name) {
      console.warn("updateClassSlots: Intento de reserva por usuario no miembro, no autenticado, o sin memberId/name.");
      toast({ title: "Error de Usuario", description: "Tu cuenta de miembro no está completamente configurada para reservas.", variant: "destructive"});
      return false;
    }
    
    // Use the ref to get the most up-to-date class list for the pre-check
    const currentClassFromState = classesRef.current.find(c => c.id === classId);
    if (currentClassFromState && currentClassFromState.bookedByMemberIds?.includes(user.memberId)) {
      toast({
        title: "Reserva Duplicada",
        description: "Ya te encuentras registrado en esta clase.",
        variant: "destructive",
      });
      return false;
    }

    const classDocRef = doc(db, CLASSES_COLLECTION, classId);
    const bookingDocRef = doc(collection(db, CLASS_BOOKINGS_COLLECTION)); 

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
        
        const currentBookedIds = currentClassData.bookedByMemberIds || [];
        if (currentBookedIds.includes(user.memberId!)) { // This check remains as a safeguard for race conditions
            throw new Error("Ya te encuentras registrado en esta clase.");
        }
        const newBookedIds = [...currentBookedIds, user.memberId!];
        
        const newAvailableSlots = currentClassData.availableSlots - 1;
        
        transaction.update(classDocRef, { 
          availableSlots: newAvailableSlots,
          bookedByMemberIds: newBookedIds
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
      return true; 
    } catch (error: any) {
      console.error("Error en la transacción de reserva de clase:", error.message, error.code, error.details);
      toast({
          title: "Error en Reserva",
          description: error.message || "No se pudo completar la reserva en este momento.",
          variant: "destructive",
      });
      return false; 
    }
  };


  return (
    <ClassScheduleContext.Provider value={{ classes, addClass, updateClass, deleteClass, isLoading, updateClassSlots }}>
      {children}
    </ClassScheduleContext.Provider>
  );
}
