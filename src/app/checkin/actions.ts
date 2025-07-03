'use server';

import { db } from '@/lib/firebaseConfig';
import type { AdminMember, SubscriptionPlan, PaymentRecord } from '@/types';
import { collection, query, where, getDocs, limit, doc, getDoc } from 'firebase/firestore';

const MEMBERS_COLLECTION = 'members';
const PLANS_COLLECTION = 'subscriptionPlans';
const PAYMENTS_COLLECTION = 'payments';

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

/**
 * Gets a specific subscription plan by its ID from Firestore.
 * @param planId The document ID of the plan.
 * @returns The plan object if found, otherwise null.
 */
export async function getPlanByIdAction(planId: string): Promise<SubscriptionPlan | null> {
    if (!db || !planId) return null;
    try {
        const planDocRef = doc(db, PLANS_COLLECTION, planId);
        const planDocSnap = await getDoc(planDocRef);
        if (!planDocSnap.exists()) return null;
        return { id: planDocSnap.id, ...planDocSnap.data() } as SubscriptionPlan;
    } catch (error) {
        console.error(`Error fetching plan by ID (${planId}):`, error);
        return null;
    }
}

/**
 * Gets all payment records for a specific member from Firestore.
 * @param memberId The member's document ID.
 * @returns An array of payment records.
 */
export async function getPaymentsByMemberIdAction(memberId: string): Promise<PaymentRecord[]> {
    if (!db || !memberId) return [];
    try {
        const paymentsRef = collection(db, PAYMENTS_COLLECTION);
        // We query without ordering to avoid needing a composite index. Sorting is done on the client.
        const q = query(paymentsRef, where("memberId", "==", memberId));
        const querySnapshot = await getDocs(q);
        if (querySnapshot.empty) return [];
        return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PaymentRecord));
    } catch (error) {
        console.error(`Error fetching payments for member (${memberId}):`, error);
        return [];
    }
}
