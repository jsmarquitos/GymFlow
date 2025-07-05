'use server';

import { unstable_noStore as noStore } from 'next/cache';
import { db } from '@/lib/firebaseConfig';
import type { AdminMember, SubscriptionPlan, PaymentRecord, CheckinLogEntry, AdminNotificationEntry, MemberDisplayInfo } from '@/types';
import { collection, query, where, getDocs, limit, doc, getDoc, updateDoc, addDoc, runTransaction } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { formatDate, VIP_PLAN_ID, VIP_PLAN_NAME } from '@/lib/constants';

const MEMBERS_COLLECTION = 'members';
const PLANS_COLLECTION = 'subscriptionPlans';
const PAYMENTS_COLLECTION = 'payments';
const CHECKIN_LOGS_COLLECTION = 'checkinLogs';
const ADMIN_NOTIFICATIONS_COLLECTION = 'adminNotifications';

const SUSPENSION_THRESHOLD = 3; // Suspend on the 3rd warning

async function logCheckinEvent(logEntryData: Omit<CheckinLogEntry, 'logId' | 'timestamp'>): Promise<void> {
    if (!db) return;
    const newLogEntry: CheckinLogEntry = { ...logEntryData, logId: uuidv4(), timestamp: new Date().toISOString() };
    try {
        await addDoc(collection(db, CHECKIN_LOGS_COLLECTION), newLogEntry);
    } catch (error) {
        console.error("Error logging checkin event:", error);
    }
}

async function logAdminNotification(notificationData: Omit<AdminNotificationEntry, 'id' | 'timestamp' | 'notifiedAdmin'>): Promise<void> {
    if (!db) return;
    const newNotificationEntry: AdminNotificationEntry = {
        ...notificationData,
        timestamp: new Date().toISOString(),
        notifiedAdmin: false
    };
    try {
        await addDoc(collection(db, ADMIN_NOTIFICATIONS_COLLECTION), newNotificationEntry);
    } catch (error) {
        console.error("Error logging admin notification:", error);
    }
}

export async function processCheckin(dni: string): Promise<MemberDisplayInfo | { isError: true, message: string, messageType: 'info' | 'error' }> {
  noStore();
  if (!db) {
    console.error("Firestore DB is not initialized.");
    return { isError: true, message: "Error de conexión con la base de datos.", messageType: 'error' };
  }

  // 1. Find member by DNI
  const membersRef = collection(db, MEMBERS_COLLECTION);
  const q = query(membersRef, where("dni", "==", dni), limit(1));
  const querySnapshot = await getDocs(q);

  if (querySnapshot.empty) {
    const errorMessage = "DNI no encontrado. Por favor, verifica el número o consulta en recepción.";
    await logCheckinEvent({ dniSearched: dni, statusShown: 'info', messageShown: errorMessage });
    await logAdminNotification({ dniSearched: dni, checkinMessage: errorMessage, checkinStatus: 'info' });
    return { isError: true, message: errorMessage, messageType: 'info' };
  }
  
  const memberDoc = querySnapshot.docs[0];
  const member = { id: memberDoc.id, ...memberDoc.data() } as AdminMember;
  const firstName = member.name.trim().split(" ")[0];

  const isBirthday = ((birthDateString: string | null | undefined): boolean => {
    if (!birthDateString) return false;
    try {
        const today = new Date();
        const birthDate = new Date(`${birthDateString}T00:00:00`);
        return today.getMonth() === birthDate.getMonth() && today.getDate() === birthDate.getDate();
    } catch (e) {
        return false;
    }
  })(member.birthDate);

  // --- VIP Member Logic ---
  if (member.subscriptionPlanId === VIP_PLAN_ID) {
    const status = member.status === "Activo" ? "success" : "error";
    const message = member.status === "Activo" 
      ? (isBirthday ? `¡Feliz cumpleaños, ${firstName}! Te deseamos un hermoso día.` : `¡Acceso V.I.P. Concedido, ${firstName}!`)
      : `Acceso V.I.P. denegado. Tu cuenta está ${member.status.toLowerCase()}. Consulta en recepción.`;

    const result = { name: member.name, status: member.status, planName: VIP_PLAN_NAME, message, messageType: status, isVip: true, isBirthday };
    await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
    await logAdminNotification({ dniSearched: dni, memberId: member.id, memberName: member.name, checkinMessage: result.message, checkinStatus: result.messageType });
    return result;
  }
  
  // --- Already Suspended Logic ---
  if (member.status === 'Suspendido') {
    const message = "Acceso denegado. Tu cuenta está suspendida. Por favor, regulariza tu situación.";
    const result = { name: member.name, status: member.status, message, messageType: "error", isBirthday };
    await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
    await logAdminNotification({ dniSearched: dni, memberId: member.id, memberName: member.name, checkinMessage: result.message, checkinStatus: result.messageType });
    return result;
  }
  
  // --- Inactive Member Logic ---
  if (member.status === 'Inactivo') {
    const message = "Acceso denegado. Tu cuenta está inactiva. Por favor, consulta en recepción.";
    const result = { name: member.name, status: member.status, message, messageType: "error", isBirthday };
    await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
    await logAdminNotification({ dniSearched: dni, memberId: member.id, memberName: member.name, checkinMessage: result.message, checkinStatus: result.messageType });
    return result;
  }
  
  // --- Dependent Member Logic ---
  if (member.primaryMemberId) {
    const primaryMemberDoc = await getDoc(doc(db, MEMBERS_COLLECTION, member.primaryMemberId));
    if (!primaryMemberDoc.exists()) {
      const result = { name: member.name, status: member.status, planName: "Adherente (Error)", message: "Error al verificar. No se encontró el titular.", messageType: "error", isDependent: true, isBirthday };
      await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
      return result;
    }
    const primaryMember = { id: primaryMemberDoc.id, ...primaryMemberDoc.data() } as AdminMember;
    const primaryPlanDoc = primaryMember.subscriptionPlanId ? await getDoc(doc(db, PLANS_COLLECTION, primaryMember.subscriptionPlanId)) : null;
    const primaryPlan = primaryPlanDoc?.exists() ? { id: primaryPlanDoc.id, ...primaryPlanDoc.data() } as SubscriptionPlan : null;

    if (!primaryPlan || !primaryPlan.isFamilyPlan) {
      const result = { name: member.name, status: member.status, planName: "Adherente", message: `Tu titular (${primaryMember.name}) no tiene un Plan Familiar activo.`, messageType: "warning", isDependent: true, primaryMemberName: primaryMember.name, isBirthday };
      await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
      return result;
    }
    
    // Check primary member's payments
    const paymentsQuery = query(collection(db, PAYMENTS_COLLECTION), where("memberId", "==", primaryMember.id), where("status", "==", "Pagado"), limit(10));
    const primaryPaymentsSnapshot = await getDocs(paymentsQuery);
    const primaryPayments = primaryPaymentsSnapshot.docs.map(d => d.data() as PaymentRecord).sort((a, b) => new Date(b.coveredPeriodEnd).getTime() - new Date(a.coveredPeriodEnd).getTime());
    const primaryLatestPayment = primaryPayments[0] || null;
    const primaryPaidUntilDate = primaryLatestPayment ? new Date(primaryLatestPayment.coveredPeriodEnd + 'T00:00:00') : null;
    const todayForPrimary = new Date(); todayForPrimary.setHours(0, 0, 0, 0);

    if (primaryMember.status === "Activo" && primaryPaidUntilDate && primaryPaidUntilDate >= todayForPrimary) {
      const status = member.status === "Activo" ? "success" : "error";
      const message = member.status !== "Activo"
        ? `Tu cuenta de adherente está ${member.status.toLowerCase()}. Consulta en recepción.`
        : (isBirthday ? `¡Feliz cumpleaños, ${firstName}! Te deseamos un hermoso día.` : `¡Acceso Concedido! Beneficios a través de ${primaryMember.name}.`);
      
      const result = { name: member.name, status: member.status, planName: `Adherente (${primaryPlan.name})`, message, messageType: status, isDependent: true, primaryMemberName: primaryMember.name, isBirthday };
      await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
      return result;
    } else {
      const reason = primaryMember.status !== "Activo" ? "El titular no está activo." : !primaryLatestPayment ? "El titular no tiene pagos." : "El pago del titular expiró.";
      const result = { name: member.name, status: member.status, planName: `Adherente (${primaryPlan.name})`, message: `El Plan Familiar del titular no está al día. ${reason}`, messageType: "warning", isDependent: true, primaryMemberName: primaryMember.name, isBirthday };
       await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
       return result;
    }
  }

  // --- Individual Member Logic ---
  const planDoc = member.subscriptionPlanId ? await getDoc(doc(db, PLANS_COLLECTION, member.subscriptionPlanId)) : null;
  const plan = planDoc?.exists() ? { id: planDoc.id, ...planDoc.data() } as SubscriptionPlan : null;
  const memberPlanName = plan ? plan.name : 'Sin Plan';

  const paymentsQuery = query(collection(db, PAYMENTS_COLLECTION), where("memberId", "==", member.id), where("status", "==", "Pagado"), limit(10));
  const paymentsSnapshot = await getDocs(paymentsQuery);
  const payments = paymentsSnapshot.docs.map(d => d.data() as PaymentRecord).sort((a, b) => new Date(b.coveredPeriodEnd).getTime() - new Date(a.coveredPeriodEnd).getTime());
  const latestPayment = payments[0] || null;
  const paidUntilDate = latestPayment ? new Date(latestPayment.coveredPeriodEnd + 'T00:00:00') : null;
  const today = new Date(); today.setHours(0, 0, 0, 0);

  if (member.status === 'Activo' && paidUntilDate && paidUntilDate >= today) {
    const successMessage = isBirthday ? `¡Feliz cumpleaños, ${firstName}! Te deseamos un hermoso día.` : `¡Bienvenido/a de nuevo, ${firstName}!`;
    const result = { name: member.name, status: member.status, planName: memberPlanName, paidUntil: formatDate(latestPayment!.coveredPeriodEnd), message: successMessage, messageType: "success", isBirthday };
    await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
    await logAdminNotification({ dniSearched: dni, memberId: member.id, memberName: member.name, checkinMessage: result.message, checkinStatus: result.messageType });
    return result;
  }
  
  // --- Warning/Suspension Logic for Individual Member ---
  try {
    const updatedMemberData = await runTransaction(db, async (transaction) => {
        const memberRef = doc(db, MEMBERS_COLLECTION, member.id);
        const memberSnapshot = await transaction.get(memberRef);
        if (!memberSnapshot.exists()) throw new Error("Member not found in transaction");

        const currentData = memberSnapshot.data();
        const currentWarningCount = currentData.warningCount || 0;
        const newWarningCount = currentWarningCount + 1;
        
        if (newWarningCount >= SUSPENSION_THRESHOLD) {
            transaction.update(memberRef, { status: "Suspendido", warningCount: newWarningCount });
            return { ...currentData, status: "Suspendido", warningCount: newWarningCount };
        } else {
            transaction.update(memberRef, { warningCount: newWarningCount });
            return { ...currentData, warningCount: newWarningCount };
        }
    });
    
    const paidUntil = latestPayment ? formatDate(latestPayment.coveredPeriodEnd) : undefined;
    
    if(updatedMemberData.status === 'Suspendido') {
        const message = "Acceso denegado. Cuenta suspendida por falta de pago. Por favor, regulariza tu situación.";
        const result = { name: member.name, status: 'Suspendido', planName: memberPlanName, paidUntil, message, messageType: "error", isBirthday };
        await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
        await logAdminNotification({ dniSearched: dni, memberId: member.id, memberName: member.name, checkinMessage: result.message, checkinStatus: result.messageType });
        return result;
    }

    const warningReason = paidUntilDate ? `Tu último pago expiró el ${paidUntil}.` : `No encontramos un pago activo para tu plan.`;
    const message = `${warningReason} Aviso ${updatedMemberData.warningCount} de ${SUSPENSION_THRESHOLD}.`;
    const result = { name: member.name, status: member.status, planName: memberPlanName, paidUntil, message, messageType: "warning", isBirthday };
    await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
    await logAdminNotification({ dniSearched: dni, memberId: member.id, memberName: member.name, checkinMessage: result.message, checkinStatus: result.messageType });
    return result;

  } catch (error) {
    console.error("Error en la transacción de advertencia/suspensión:", error);
    return { isError: true, message: "Error al procesar el estado de la cuenta.", messageType: 'error' };
  }
}
