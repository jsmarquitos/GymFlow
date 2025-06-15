
"use client";

import type { AdminMember } from "@/types";
// MOCK_ADMIN_MEMBERS is no longer used for automatic seeding
// import { MOCK_ADMIN_MEMBERS } from "@/lib/constants"; 
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, query } from 'firebase/firestore'; // Removed writeBatch and limit as they were for seeding
// import { v4 as uuidv4 } from 'uuid'; // No longer needed for seeding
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

  const fetchMembers = useCallback(async () => {
    if (!db) { 
      console.error("Firestore no está inicializado (MemberContext). No se pueden cargar los miembros."); 
      setMembers([]); 
      setIsLoading(false); 
      return; 
    }
    try {
      const membersCollectionRef = collection(db, MEMBERS_COLLECTION);
      // Removed the logic that checks if the collection is empty and seeds MOCK_ADMIN_MEMBERS.
      // Now it will only fetch existing members.
      const allDocsSnapshot = await getDocs(membersCollectionRef);
      const fetchedMembers = allDocsSnapshot.docs.map(doc => ({ 
          id: doc.id, 
          ...doc.data(), 
          primaryMemberId: doc.data().primaryMemberId || null,
          phone: doc.data().phone || null 
      } as AdminMember));
      setMembers(fetchedMembers.sort((a,b) => a.name.localeCompare(b.name)));
      
    } catch (error) {
      console.error("Error al obtener miembros de Firestore (MemberContext):", error);
      setMembers([]); 
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authIsLoading) { 
      if (user && user.role === 'admin') { 
        setIsLoading(true); 
        fetchMembers();
      } else if (!user) { // Also fetch for non-logged-in users for check-in page
        setIsLoading(true);
        fetchMembers();
      } else { // For logged-in non-admin users, clear members if not needed, or handle appropriately
        setMembers([]);
        setIsLoading(false);
      }
    }
  }, [user, authIsLoading, fetchMembers]); 

  const addMember = useCallback(async (newMemberData: Omit<AdminMember, 'id'>): Promise<AdminMember | undefined> => {
    if (!db) { console.error("Firestore no inicializado (MemberContext)."); return undefined; }
    try {
      const memberToAdd = { 
        ...newMemberData, 
        primaryMemberId: newMemberData.primaryMemberId || null,
        phone: newMemberData.phone || null 
      };
      const docRef = await addDoc(collection(db, MEMBERS_COLLECTION), memberToAdd);
      const addedMember = { ...memberToAdd, id: docRef.id };
      setMembers(prevMembers => [...prevMembers, addedMember].sort((a,b) => a.name.localeCompare(b.name)));
      return addedMember; 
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
      setMembers(prevMembers => prevMembers.map(m => m.id === memberToUpdate.id ? memberToUpdate : m).sort((a,b) => a.name.localeCompare(b.name)));
    } catch (error) {
      console.error("Error al actualizar miembro en Firestore (MemberContext):", error);
    }
  }, []);

  const deleteMember = useCallback(async (memberId: string) => {
    if (!db) { console.error("Firestore no inicializado (MemberContext)."); return; }
    try {
      const memberDocRef = doc(db, MEMBERS_COLLECTION, memberId);
      await deleteDoc(memberDocRef);
      setMembers(prevMembers => prevMembers.filter(m => m.id !== memberId));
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
