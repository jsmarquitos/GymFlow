
"use client";

import type { AdminMember } from "@/types";
import { MOCK_ADMIN_MEMBERS } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, writeBatch, query, limit } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { useAuth } from "@/hooks/useAuth"; // Import useAuth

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
  const [isLoading, setIsLoading] = useState(true); // Start true
  const { user, isLoading: authIsLoading } = useAuth(); // Get user and auth loading state

  const fetchMembers = useCallback(async () => {
    if (!db) { 
      console.error("Firestore no está inicializado (MemberContext). No se pueden cargar los miembros."); 
      setMembers([]); 
      setIsLoading(false); 
      return; 
    }
    try {
      const membersCollectionRef = collection(db, MEMBERS_COLLECTION);
      const q = query(membersCollectionRef, limit(1));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        console.log('Colección de miembros vacía (MemberContext), poblando con datos mock...');
        const batch = writeBatch(db);
        MOCK_ADMIN_MEMBERS.forEach(member => {
          const docRef = doc(db, MEMBERS_COLLECTION, member.id || uuidv4());
          batch.set(docRef, member);
        });
        await batch.commit();
        setMembers(MOCK_ADMIN_MEMBERS.sort((a,b) => a.name.localeCompare(b.name)));
      } else {
        const allDocsSnapshot = await getDocs(membersCollectionRef);
        const fetchedMembers = allDocsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AdminMember));
        setMembers(fetchedMembers.sort((a,b) => a.name.localeCompare(b.name)));
      }
    } catch (error) {
      console.error("Error al obtener miembros de Firestore (MemberContext):", error);
      setMembers([]); 
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authIsLoading) { // Wait for auth to resolve
      if (user && user.role === 'admin') { // Only fetch if admin user is confirmed
        setIsLoading(true); // Explicitly set loading before fetch
        fetchMembers();
      } else {
        // Not an admin or no user, so clear members and stop loading for this context
        setMembers([]);
        setIsLoading(false);
      }
    }
    // If authIsLoading is true, isLoading (for members) remains true (its initial state)
  }, [user, authIsLoading, fetchMembers]); // Depend on user and authIsLoading

  const addMember = async (newMemberData: Omit<AdminMember, 'id'>) => {
    if (!db) { console.error("Firestore no inicializado (MemberContext)."); return; }
    try {
      const docRef = await addDoc(collection(db, MEMBERS_COLLECTION), newMemberData);
      setMembers(prevMembers => [...prevMembers, { ...newMemberData, id: docRef.id }].sort((a,b) => a.name.localeCompare(b.name)));
    } catch (error) {
      console.error("Error al añadir miembro a Firestore (MemberContext):", error);
    }
  };

  const updateMember = async (updatedMemberData: AdminMember) => {
    if (!db) { console.error("Firestore no inicializado (MemberContext)."); return; }
    try {
      const memberDocRef = doc(db, MEMBERS_COLLECTION, updatedMemberData.id);
      await updateDoc(memberDocRef, updatedMemberData);
      setMembers(prevMembers => prevMembers.map(m => m.id === updatedMemberData.id ? updatedMemberData : m).sort((a,b) => a.name.localeCompare(b.name)));
    } catch (error) {
      console.error("Error al actualizar miembro en Firestore (MemberContext):", error);
    }
  };

  const deleteMember = async (memberId: string) => {
    if (!db) { console.error("Firestore no inicializado (MemberContext)."); return; }
    try {
      const memberDocRef = doc(db, MEMBERS_COLLECTION, memberId);
      await deleteDoc(memberDocRef);
      setMembers(prevMembers => prevMembers.filter(m => m.id !== memberId));
    } catch (error) {
      console.error("Error al eliminar miembro de Firestore (MemberContext):", error);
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
