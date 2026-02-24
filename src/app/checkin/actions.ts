'use server';

/**
 * @fileOverview This file is now empty as check-in logic has been moved to the client
 * to ensure correct Firestore permission handling in the Kiosko context.
 */

export async function processCheckin() {
  return { isError: true, message: "Use client-side check-in logic.", messageType: 'error' };
}

export async function processStaffClocking() {
  return { success: false, message: "Use client-side clocking logic." };
}

export async function processMemberAccessFromStaff() {
  return { isError: true, message: "Use client-side access logic.", messageType: 'error' };
}
