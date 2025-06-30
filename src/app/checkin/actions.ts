'use server';

import { db } from '@/lib/firebaseConfig';
import type { AdminMember } from '@/types';
import { collection, query, where, getDocs, limit, doc, getDoc } from 'firebase/firestore';

const MEMBERS_COLLECTION = 'members';

/**
 * Finds a member by their DNI directly from Firestore.
 * This is more reliable than client-side search for real-time check-ins.
 * @param dni The DNI to search for.
 * @returns The member object if found, otherwise null.
 */
export async function findMemberByDni(dni: string): Promise<AdminMember | null> {
  if (!db) {
    console.error("Firestore DB is not initialized.");
    throw new Error("Database connection error.");
  }
  if (!dni || typeof dni !== 'string') {
    return null;
  }

  try {
    const membersRef = collection(db, MEMBERS_COLLECTION);
    const q = query(membersRef, where("dni", "==", dni), limit(1));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
      return null;
    }

    const memberDoc = querySnapshot.docs[0];
    return { id: memberDoc.id, ...memberDoc.data() } as AdminMember;
  } catch (error) {
    console.error(`Error fetching member by DNI (${dni}):`, error);
    return null;
  }
}

/**
 * Finds a member by their ID directly from Firestore.
 * @param id The member's document ID.
 * @returns The member object if found, otherwise null.
 */
export async function findMemberById(id: string): Promise<AdminMember | null> {
    if (!db) {
        console.error("Firestore DB is not initialized.");
        throw new Error("Database connection error.");
    }
    if (!id || typeof id !== 'string') {
        return null;
    }

    try {
        const memberDocRef = doc(db, MEMBERS_COLLECTION, id);
        const memberDocSnap = await getDoc(memberDocRef);

        if (!memberDocSnap.exists()) {
            return null;
        }
        
        return { id: memberDocSnap.id, ...memberDocSnap.data() } as AdminMember;

    } catch (error) {
        console.error(`Error fetching member by ID (${id}):`, error);
        return null;
    }
}
