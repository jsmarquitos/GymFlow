
"use client";

import type { AdminMember } from "@/types";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, query, onSnapshot, addDoc, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { useAuth } from "@/hooks/useAuth"; 

interface MemberContextType {
  members: AdminMember[];
  addMember: (newMember: Omit<AdminMember, 'id'>) => Promise<AdminMember | undefined>;
  updateMember: (updatedMember: AdminMember) => Promise<void>;
  deleteMember: (memberId: string) => Promise<void>;
  isLoading: boolean;
  getMemberById: (memberId: string) => AdminMember | undefined;
  getMemberByDni: (dni: string) => AdminMember | undefined;
  getDependentsOfMember: (primaryMemberId: string) => AdminMember[];
}

export const MemberContext = createContext<MemberContextType | undefined>(undefined);

const MEMBERS_COLLECTION = 'members';

export function MemberProvider({ children }: { children: ReactNode }) {
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [isLoading, setIsLoading] = useState(true); 
  const { user, isLoading: authIsLoading } = useAuth(); 

  useEffect(() => {
    let unsubscribe = () => {};

    const loadMembers = () => {
      // setIsLoading(true); // isLoading is set to true initially and then false after the first snapshot
      if (!db) {
        console.error("Firestore no está inicializado (MemberContext).");
        setMembers([]);
        setIsLoading(false);
        return;
      }

      const q = query(collection(db, MEMBERS_COLLECTION));
      unsubscribe = onSnapshot(q, (querySnapshot) => {
        const fetchedMembers = querySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          primaryMemberId: doc.data().primaryMemberId || null,
          phone: doc.data().phone || null
        } as AdminMember));
        setMembers(fetchedMembers.sort((a, b) => a.name.localeCompare(b.name)));
        setIsLoading(false); // Set loading false after first data or update
      }, (error) => {
        console.error("Error al obtener miembros de Firestore (MemberContext):", error);
        setMembers([]);
        setIsLoading(false);
      });
    };

    if (!authIsLoading) { 
      if ((user && user.role === 'admin') || !user) { 
        setIsLoading(true); // Set loading true before starting the listener
        loadMembers();
      } else { 
        setMembers([]);
        setIsLoading(false);
      }
    } else {
      // If auth is still loading, reflect that in the context's isLoading state
      setIsLoading(true);
    }

    return () => unsubscribe();
  }, [user, authIsLoading]);

  const addMember = useCallback(async (newMemberData: Omit<AdminMember, 'id'>): Promise<AdminMember | undefined> => {
    if (!db) { console.error("Firestore no inicializado (MemberContext)."); return undefined; }
    try {
      const memberToAdd = { 
        ...newMemberData, 
        primaryMemberId: newMemberData.primaryMemberId || null,
        phone: newMemberData.phone || null 
      };
      const docRef = await addDoc(collection(db, MEMBERS_COLLECTION), memberToAdd);
      // No need to manually update state, onSnapshot will handle it.
      return { ...memberToAdd, id: docRef.id }; 
    } catch (error) {
      console.error("Error al añadir miembro a Firestore (MemberContext):", error);
      return undefined;
    }
  }, []);

  const updateMember = useCallback(async (updatedMemberData: AdminMember) => {
    if (!db) { console.error("Firestore no inicializado (MemberContext)."); return; }
    try {
      const memberToUpdate = { 
        ...updatedMemberData, 
        primaryMemberId: updatedMemberData.primaryMemberId || null,
        phone: updatedMemberData.phone || null
      };
      const memberDocRef = doc(db, MEMBERS_COLLECTION, memberToUpdate.id);
      await updateDoc(memberDocRef, memberToUpdate);
      // No need to manually update state, onSnapshot will handle it.
    } catch (error) {
      console.error("Error al actualizar miembro en Firestore (MemberContext):", error);
    }
  }, []);

  const deleteMember = useCallback(async (memberId: string) => {
    if (!db) { console.error("Firestore no inicializado (MemberContext)."); return; }
    try {
      const memberDocRef = doc(db, MEMBERS_COLLECTION, memberId);
      await deleteDoc(memberDocRef);
      // No need to manually update state, onSnapshot will handle it.
    } catch (error) {
      console.error("Error al eliminar miembro de Firestore (MemberContext):", error);
    }
  }, []);

  const getMemberById = useCallback((memberId: string): AdminMember | undefined => {
    return members.find(member => member.id === memberId);
  }, [members]);

  const getMemberByDni = useCallback((dni: string): AdminMember | undefined => {
    return members.find(member => member.dni === dni);
  }, [members]);

  const getDependentsOfMember = useCallback((primaryMemberId: string): AdminMember[] => {
    return members.filter(member => member.primaryMemberId === primaryMemberId);
  }, [members]);

  const contextValue: MemberContextType = {
    members,
    addMember,
    updateMember,
    deleteMember,
    isLoading,
    getMemberById,
    getMemberByDni,
    getDependentsOfMember,
  };

  return (
    <MemberContext.Provider value={contextValue}>
      {children}
    </MemberContext.Provider>
  );
}
