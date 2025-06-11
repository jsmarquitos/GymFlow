
"use client";

import type { AdminMember } from "@/types";
import { MOCK_ADMIN_MEMBERS } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, writeBatch, query, limit } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';

interface MemberContextType {
  members: AdminMember[];
  addMember: (newMember: Omit<AdminMember, 'id'>) => Promise<void>;
  updateMember: (updatedMember: AdminMember) => Promise<void>;
  deleteMember: (memberId: string) => Promise<void>;
  isLoading: boolean;
  getMemberById: (memberId: string) => AdminMember | undefined;
  getMemberByDni: (dni: string) => AdminMember | undefined;
}

export const MemberContext = createContext<MemberContextType | undefined>(undefined);

const MEMBERS_COLLECTION = 'members';

export function MemberProvider({ children }: { children: ReactNode }) {
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchMembers = useCallback(async () => {
    setIsLoading(true);
    if (!db) { 
      console.error("Firestore no está inicializado. No se pueden cargar los miembros."); 
      setMembers([]); // Establecer a vacío si no hay DB
      setIsLoading(false); 
      return; 
    }
    try {
      const membersCollectionRef = collection(db, MEMBERS_COLLECTION);
      const q = query(membersCollectionRef, limit(1));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        console.log('Colección de miembros vacía, poblando con datos mock...');
        const batch = writeBatch(db);
        MOCK_ADMIN_MEMBERS.forEach(member => {
          const docRef = doc(db, MEMBERS_COLLECTION, member.id || uuidv4());
          batch.set(docRef, member);
        });
        await batch.commit();
        setMembers(MOCK_ADMIN_MEMBERS.sort((a,b) => a.name.localeCompare(b.name))); // Establecer con mocks después de sembrar
      } else {
        const allDocsSnapshot = await getDocs(membersCollectionRef);
        const fetchedMembers = allDocsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AdminMember));
        setMembers(fetchedMembers.sort((a,b) => a.name.localeCompare(b.name)));
      }
    } catch (error) {
      console.error("Error al obtener miembros de Firestore:", error);
      setMembers([]); // Establecer a vacío en caso de error
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const addMember = async (newMemberData: Omit<AdminMember, 'id'>) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const docRef = await addDoc(collection(db, MEMBERS_COLLECTION), newMemberData);
      setMembers(prevMembers => [...prevMembers, { ...newMemberData, id: docRef.id }].sort((a,b) => a.name.localeCompare(b.name)));
    } catch (error) {
      console.error("Error al añadir miembro a Firestore:", error);
    }
  };

  const updateMember = async (updatedMemberData: AdminMember) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const memberDocRef = doc(db, MEMBERS_COLLECTION, updatedMemberData.id);
      await updateDoc(memberDocRef, updatedMemberData);
      setMembers(prevMembers => prevMembers.map(m => m.id === updatedMemberData.id ? updatedMemberData : m).sort((a,b) => a.name.localeCompare(b.name)));
    } catch (error) {
      console.error("Error al actualizar miembro en Firestore:", error);
    }
  };

  const deleteMember = async (memberId: string) => {
    if (!db) { console.error("Firestore no inicializado."); return; }
    try {
      const memberDocRef = doc(db, MEMBERS_COLLECTION, memberId);
      await deleteDoc(memberDocRef);
      setMembers(prevMembers => prevMembers.filter(m => m.id !== memberId));
    } catch (error) {
      console.error("Error al eliminar miembro de Firestore:", error);
    }
  };

  const getMemberById = useCallback((memberId: string) => {
    return members.find(member => member.id === memberId);
  }, [members]);

  const getMemberByDni = useCallback((dni: string) => {
    return members.find(member => member.dni === dni);
  }, [members]);


  return (
    <MemberContext.Provider value={{ members, addMember, updateMember, deleteMember, isLoading, getMemberById, getMemberByDni }}>
      {children}
    </MemberContext.Provider>
  );
}
