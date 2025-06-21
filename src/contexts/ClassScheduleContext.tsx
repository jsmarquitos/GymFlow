
"use client";

import type { ClassSchedule, ClassBooking } from "@/types";
import { MOCK_CLASS_SCHEDULES } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback, useRef } from 'react';
import { db, serverTimestamp } from '@/lib/firebaseConfig';
import { collection, addDoc, doc, updateDoc, deleteDoc, writeBatch, query, onSnapshot, runTransaction, where, collectionGroup, getDocs } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface ClassScheduleContextType {
  classes: ClassSchedule[];
  bookings: ClassBooking[];
  addClass: (newClass: Omit<ClassSchedule, 'id'>) => Promise<void>;
  updateClass: (updatedClass: ClassSchedule) => Promise<void>;
  deleteClass: (classId: string) => Promise<void>;
  isLoading: boolean;
  bookClassForDate: (classInfo: ClassSchedule, classDate: string) => Promise<boolean>;
  getBookingCountForClassDate: (classId: string, classDate: string) => number;
  isMemberBookedForClassDate: (classId: string, classDate: string, memberId: string) => boolean;
}

export const ClassScheduleContext = createContext<ClassScheduleContextType | undefined>(undefined);

const CLASSES_COLLECTION = 'classes';
const CLASS_BOOKINGS_COLLECTION = 'classBookings';

export function ClassScheduleProvider({ children }: { children: ReactNode }) {
  const [classes, setClasses] = useState<ClassSchedule[]>([]);
  const [bookings, setBookings] = useState<ClassBooking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth();
  const hasSeeded = useRef(false);

  useEffect(() => {
    setIsLoading(true);
    if (!db) {
      console.error("[ClassScheduleContext] Firestore no está inicializado.");
      setClasses(MOCK_CLASS_SCHEDULES);
      setIsLoading(false);
      return;
    }

    const classesCollectionRef = collection(db, CLASSES_COLLECTION);
    
    // Listener for classes templates
    const unsubscribeClasses = onSnapshot(query(classesCollectionRef), async (snapshot) => {
      if (snapshot.empty && MOCK_CLASS_SCHEDULES.length > 0 && !hasSeeded.current) {
        hasSeeded.current = true;
        console.log('[ClassScheduleContext] Colección de clases vacía, poblando con datos mock...');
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
            setIsLoading(false);
        }
      } else {
        const fetchedClasses = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as ClassSchedule));
        setClasses(fetchedClasses);
        // Only set loading to false after both listeners have fired once
      }
    }, (error) => {
      console.error("Error al obtener clases de Firestore (onSnapshot):", error);
      setClasses(MOCK_CLASS_SCHEDULES);
      setIsLoading(false);
    });

    // Listener for recent and upcoming bookings
    const today = new Date();
    const twoWeeksAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 14);
    const todayStr = format(twoWeeksAgo, 'yyyy-MM-dd'); // Fetch bookings from the recent past too for admin view
    
    const bookingsQuery = query(collection(db, CLASS_BOOKINGS_COLLECTION), where('classDate', '>=', todayStr));
    const unsubscribeBookings = onSnapshot(bookingsQuery, (snapshot) => {
      const fetchedBookings = snapshot.docs.map(d => {
        const data = d.data();
        return {
          id: d.id,
          ...data,
          bookingTime: data.bookingTime, // Keep as is from Firestore
          classDate: data.classDate,
        } as ClassBooking;
      });
      setBookings(fetchedBookings);
      setIsLoading(false); // Set loading false after data is fetched
    }, (error) => {
      console.error("Error al obtener reservas de Firestore (onSnapshot):", error);
      setBookings([]);
      setIsLoading(false);
    });


    return () => {
      unsubscribeClasses();
      unsubscribeBookings();
    }
  }, []);

  const addClass = useCallback(async (newClassData: Omit<ClassSchedule, 'id'>) => {
    if (!db || !user || (user.role !== 'admin' && user.role !== 'reception')) {
      console.error("[ClassScheduleContext addClass] Firestore no inicializado o sin permisos de admin/recepción."); return;
    }
    try {
      await addDoc(collection(db, CLASSES_COLLECTION), newClassData);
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
      await updateDoc(classDocRef, dataToUpdate);
    } catch (error) {
      console.error("[ClassScheduleContext updateClass] Error al actualizar clase en Firestore:", error);
      toast({ title: "Error de Actualización", description: "No se pudo guardar los cambios de la clase en la base de datos.", variant: "destructive" });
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
  
  const bookClassForDate = async (classInfo: ClassSchedule, classDate: string): Promise<boolean> => {
    if (!db) { console.error("Firestore no inicializado."); return false; }
    if (!user || user.role !== 'member' || !user.memberId || !user.name) {
      toast({ title: "Error de Usuario", description: "Tu cuenta de miembro no está completamente configurada para reservas.", variant: "destructive"});
      return false;
    }

    try {
      await runTransaction(db, async (transaction) => {
        const bookingsQuery = query(
          collection(db, CLASS_BOOKINGS_COLLECTION),
          where('classId', '==', classInfo.id),
          where('classDate', '==', classDate)
        );
        const bookingsSnapshot = await getDocs(bookingsQuery);
        
        const isAlreadyBooked = bookingsSnapshot.docs.some(doc => doc.data().memberId === user.memberId);
        if (isAlreadyBooked) {
          throw new Error("Ya te encuentras registrado en esta clase para esta fecha.");
        }
        
        if (bookingsSnapshot.size >= classInfo.totalSlots) {
          throw new Error("No quedan cupos disponibles para esta clase en esta fecha.");
        }
        
        const newBookingRef = doc(collection(db, CLASS_BOOKINGS_COLLECTION));
        const bookingData: Omit<ClassBooking, 'id'> = {
          classId: classInfo.id,
          classDate: classDate,
          className: classInfo.name, 
          userId: user.id, 
          memberId: user.memberId!,
          memberName: user.name!,
          bookingTime: serverTimestamp()
        };
        transaction.set(newBookingRef, bookingData);
      });
      console.log(`Reserva para ${user.name} en ${classInfo.name} para el ${classDate} exitosa.`);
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

  const getBookingCountForClassDate = useCallback((classId: string, classDate: string) => {
    return bookings.filter(b => b.classId === classId && b.classDate === classDate).length;
  }, [bookings]);
  
  const isMemberBookedForClassDate = useCallback((classId: string, classDate: string, memberId: string) => {
    return bookings.some(b => b.classId === classId && b.classDate === classDate && b.memberId === memberId);
  }, [bookings]);

  return (
    <ClassScheduleContext.Provider value={{ classes, bookings, addClass, updateClass, deleteClass, isLoading, bookClassForDate, getBookingCountForClassDate, isMemberBookedForClassDate }}>
      {children}
    </ClassScheduleContext.Provider>
  );
}
