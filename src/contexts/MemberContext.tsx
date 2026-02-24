
"use client";

import type { AdminMember } from "@/types";
import { MOCK_ADMIN_MEMBERS } from '@/lib/constants';
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, query, onSnapshot, addDoc, doc, updateDoc, deleteDoc, writeBatch, getDocs, where, limit } from 'firebase/firestore';
import { useAuth } from "@/hooks/useAuth"; 
import { v4 as uuidv4 } from 'uuid';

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
const USERS_COLLECTION = 'users';

export function MemberProvider({ children }: { children: ReactNode }) {
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [isLoading, setIsLoading] = useState(true); 
  const { user, isLoading: authIsLoading } = useAuth(); 

  useEffect(() => {
    let unsubscribe = () => {};

    const initializeAndListen = async () => {
      if (!db) {
        console.error("Firestore no está inicializado (MemberContext).");
        setMembers([]);
        setIsLoading(false);
        return;
      }
      setIsLoading(true);

      const membersCollectionRef = collection(db, MEMBERS_COLLECTION);
      
      try {
        const initialSnapshot = await getDocs(membersCollectionRef);
        if (initialSnapshot.empty && MOCK_ADMIN_MEMBERS.length > 0) {
          console.log('[MemberContext] Firestore collection empty, seeding mock members...');
          const batch = writeBatch(db);
          MOCK_ADMIN_MEMBERS.forEach(member => {
            const memberId = member.id || uuidv4();
            const docRef = doc(db, MEMBERS_COLLECTION, memberId);
            batch.set(docRef, { ...member, id: memberId });
          });
          await batch.commit();
        }
      } catch (e) {
        console.error("Error during initial member check/seed:", e);
      }

      const q = query(membersCollectionRef);
      unsubscribe = onSnapshot(q, (querySnapshot) => {
        const fetchedMembers = querySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          primaryMemberId: doc.data().primaryMemberId || null,
          phone: doc.data().phone || null,
          birthDate: doc.data().birthDate || null,
        } as AdminMember));
        setMembers(fetchedMembers.sort((a, b) => a.name.localeCompare(b.name)));
        setIsLoading(false); 
      }, (error) => {
        console.error("Error al obtener miembros de Firestore (MemberContext):", error);
        setMembers([]);
        setIsLoading(false);
      });
    };

    if (!authIsLoading) {
      if ((user && (user.role === 'admin' || user.role === 'reception')) || !user) {
        initializeAndListen();
      } else {
        setMembers([]);
        setIsLoading(false);
      }
    }

    return () => unsubscribe();
  }, [user, authIsLoading]);

  const addMember = useCallback(async (newMemberData: Omit<AdminMember, 'id'>): Promise<AdminMember | undefined> => {
    if (!db) { console.error("Firestore no inicializado (MemberContext)."); return undefined; }
    try {
      // Create a clean object with only persistable fields to avoid undefined values in Firestore
      const memberToAdd = { 
        name: newMemberData.name,
        email: newMemberData.email || null,
        joinDate: newMemberData.joinDate,
        birthDate: newMemberData.birthDate || null,
        status: newMemberData.status,
        subscriptionPlanId: newMemberData.subscriptionPlanId || null,
        dni: newMemberData.dni || null,
        phone: newMemberData.phone || null,
        hierarchyId: newMemberData.hierarchyId || null,
        primaryMemberId: newMemberData.primaryMemberId || null,
        isStaff: !!newMemberData.isStaff,
      };
      const docRef = await addDoc(collection(db, MEMBERS_COLLECTION), memberToAdd);
      return { ...memberToAdd, id: docRef.id } as AdminMember; 
    } catch (error) {
      console.error("Error al añadir miembro a Firestore (MemberContext):", error);
      return undefined;
    }
  }, []);

  const updateMember = useCallback(async (updatedMemberData: AdminMember) => {
    if (!db) { console.error("Firestore no inicializado (MemberContext)."); return; }
    try {
      // Define precisely which fields to send to Firestore to avoid 'undefined' values
      // and to prevent persisting UI-calculated fields like 'lastPaymentDate'.
      const memberToUpdate = { 
        name: updatedMemberData.name,
        email: updatedMemberData.email || null,
        joinDate: updatedMemberData.joinDate,
        birthDate: updatedMemberData.birthDate || null,
        status: updatedMemberData.status,
        subscriptionPlanId: updatedMemberData.subscriptionPlanId || null,
        dni: updatedMemberData.dni || null,
        phone: updatedMemberData.phone || null,
        hierarchyId: updatedMemberData.hierarchyId || null,
        primaryMemberId: updatedMemberData.primaryMemberId || null,
        isStaff: !!updatedMemberData.isStaff,
      };
      const memberDocRef = doc(db, MEMBERS_COLLECTION, updatedMemberData.id);
      await updateDoc(memberDocRef, memberToUpdate);
    } catch (error) {
      console.error("Error al actualizar miembro en Firestore (MemberContext):", error);
    }
  }, []);

  const deleteMember = useCallback(async (memberId: string) => {
    if (!db) {
      console.error("Firestore no inicializado (MemberContext).");
      return;
    }
    try {
      const batch = writeBatch(db);

      const memberDocRef = doc(db, MEMBERS_COLLECTION, memberId);
      batch.delete(memberDocRef);
      console.log(`[MemberContext] Member ${memberId} queued for deletion.`);

      const usersCollectionRef = collection(db, USERS_COLLECTION);
      const q = query(usersCollectionRef, where("memberId", "==", memberId), limit(1));
      
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        const userDoc = querySnapshot.docs[0];
        batch.delete(userDoc.ref);
        console.log(`[MemberContext] User document ${userDoc.id} (linked to member ${memberId}) queued for deletion.`);
      } else {
        console.log(`[MemberContext] No user document found linked to member ${memberId}. No user doc to delete.`);
      }

      await batch.commit();
      console.log(`[MemberContext] Deletion batch for member ${memberId} committed successfully.`);
      
    } catch (error) {
      console.error("Error al eliminar miembro y/o usuario de Firestore (MemberContext):", error);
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
