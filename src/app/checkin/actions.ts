'use server';

import { db } from '@/lib/firebaseConfig';
import type { AdminMember, SubscriptionPlan, PaymentRecord, CheckinLogEntry, AdminNotificationEntry, MemberDisplayInfo, StaffAttendanceLog } from '@/types';
import { collection, query, where, getDocs, limit, doc, getDoc, addDoc } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { formatDate, VIP_PLAN_ID, VIP_PLAN_NAME, BONIFICADO_PLAN_ID, BONIFICADO_PLAN_NAME } from '@/lib/constants';
import { getDay, parseISO, differenceInDays } from 'date-fns';

const MEMBERS_COLLECTION = 'members';
const PLANS_COLLECTION = 'subscriptionPlans';
const PAYMENTS_COLLECTION = 'payments';
const CHECKIN_LOGS_COLLECTION = 'checkinLogs';
const STAFF_ATTENDANCE_COLLECTION = 'staffAttendance';
const ADMIN_NOTIFICATIONS_COLLECTION = 'adminNotifications';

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

  // Logic for STAFF / Receptionists
  if (member.isStaff) {
    return {
      name: member.name,
      status: member.status,
      message: `Hola ${firstName}, ¿vienes a trabajar o a entrenar?`,
      messageType: 'info',
      isStaff: true,
      memberId: member.id
    };
  }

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
  
  // 2. --- Check member status first (Highest Priority) ---
  if (member.status === 'Suspendido' || member.status === 'Inactivo') {
    const message = `Acceso denegado. Tu cuenta está ${member.status.toLowerCase()}. Por favor, regulariza tu situación en recepción.`;
    const result = { name: member.name, status: member.status, message, messageType: "error" as const, isBirthday };
    await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
    await logAdminNotification({ dniSearched: dni, memberId: member.id, memberName: member.name, checkinMessage: result.message, checkinStatus: result.messageType });
    return result;
  }
  
  // 3. --- Bonificado Plan Logic (High Priority) ---
  if (member.subscriptionPlanId === BONIFICADO_PLAN_ID) {
    const todayDay = getDay(new Date()); // 0: Sunday, 1: Monday, ..., 6: Saturday
    const allowedDays = [1, 3, 5]; // Monday, Wednesday, Friday
    
    if (!allowedDays.includes(todayDay)) {
      const errorMessage = "Plan Bonificado: Acceso permitido solo Lunes, Miércoles y Viernes.";
      const result = { name: member.name, status: member.status, planName: BONIFICADO_PLAN_NAME, message: errorMessage, messageType: "warning" as const, isBonificado: true, isBirthday };
      await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
      await logAdminNotification({ dniSearched: dni, memberId: member.id, memberName: member.name, checkinMessage: result.message, checkinStatus: result.messageType });
      return result;
    }

    // Check if it's the first month for Bonificado plan
    let isFirstMonth = false;
    if (member.joinDate) {
        try {
            const joinDate = parseISO(member.joinDate);
            const today = new Date();
            isFirstMonth = joinDate.getFullYear() === today.getFullYear() && joinDate.getMonth() === today.getMonth();
        } catch (e) {
            console.error("Could not parse member joinDate:", member.joinDate, e);
        }
    }

    if (isFirstMonth) {
        const successMessage = isBirthday ? `¡Feliz cumpleaños, ${firstName}! Disfruta tu día.` : `¡Acceso Bonificado Concedido, ${firstName}!`;
        const result = { name: member.name, status: member.status, planName: BONIFICADO_PLAN_NAME, message: successMessage, messageType: "success" as const, isBonificado: true, isBirthday };
        await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
        await logAdminNotification({ dniSearched: dni, memberId: member.id, memberName: member.name, checkinMessage: result.message, checkinStatus: result.messageType });
        return result;
    }
  }
  
  // 4. --- Dependent Member Logic ---
  if (member.primaryMemberId) {
    const primaryMemberDoc = await getDoc(doc(db, MEMBERS_COLLECTION, member.primaryMemberId));
    if (!primaryMemberDoc.exists()) {
      const result = { name: member.name, status: member.status, planName: "Adherente (Error)", message: "Error al verificar. No se encontró el titular.", messageType: "error" as const, isDependent: true, isBirthday };
      await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
      return result;
    }
    const primaryMember = { id: primaryMemberDoc.id, ...primaryMemberDoc.data() } as AdminMember;
    const primaryPlanDoc = primaryMember.subscriptionPlanId ? await getDoc(doc(db, PLANS_COLLECTION, primaryMember.subscriptionPlanId)) : null;
    const primaryPlan = primaryPlanDoc?.exists() ? { id: primaryPlanDoc.id, ...primaryPlanDoc.data() } as SubscriptionPlan : null;

    if (!primaryPlan || !primaryPlan.isFamilyPlan) {
      const result = { name: member.name, status: member.status, planName: "Adherente", message: `Tu titular (${primaryMember.name}) no tiene un Plan Familiar activo.`, messageType: "warning" as const, isDependent: true, primaryMemberName: primaryMember.name, isBirthday };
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
      const result = { name: member.name, status: member.status, planName: `Adherente (${primaryPlan.name})`, message: `El Plan Familiar del titular no está al día. ${reason}`, messageType: "warning" as const, isDependent: true, primaryMemberName: primaryMember.name, isBirthday };
       await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
       return result;
    }
  }

  // 5. --- Individual Member Logic (including Bonificado after first month) ---
  const planDoc = member.subscriptionPlanId ? await getDoc(doc(db, PLANS_COLLECTION, member.subscriptionPlanId)) : null;
  const plan = planDoc?.exists() ? { id: planDoc.id, ...planDoc.data() } as SubscriptionPlan : null;
  const memberPlanName = plan ? plan.name : 'Sin Plan';
  
  const paymentsQuery = query(collection(db, PAYMENTS_COLLECTION), where("memberId", "==", member.id), where("status", "==", "Pagado"), limit(10));
  const paymentsSnapshot = await getDocs(paymentsQuery);
  const payments = paymentsSnapshot.docs.map(d => d.data() as PaymentRecord).sort((a, b) => new Date(b.coveredPeriodEnd).getTime() - new Date(a.coveredPeriodEnd).getTime());
  const latestPayment = payments[0] || null;
  const paidUntilDate = latestPayment ? new Date(latestPayment.coveredPeriodEnd + 'T00:00:00') : null;
  const today = new Date(); today.setHours(0, 0, 0, 0);

  // 5a. --- Check for paid and active members ---
  if (member.status === 'Activo' && paidUntilDate && paidUntilDate >= today) {
    let successMessage = isBirthday ? `¡Feliz cumpleaños, ${firstName}! Te deseamos un hermoso día.` : `¡Bienvenido/a de nuevo, ${firstName}!`;
    if(member.subscriptionPlanId === BONIFICADO_PLAN_ID) successMessage = `¡Acceso Bonificado Concedido, ${firstName}!`;

    const result = { name: member.name, status: member.status, planName: memberPlanName, paidUntil: formatDate(latestPayment!.coveredPeriodEnd), message: successMessage, messageType: "success" as const, isBirthday, isBonificado: member.subscriptionPlanId === BONIFICADO_PLAN_ID };
    await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
    await logAdminNotification({ dniSearched: dni, memberId: member.id, memberName: member.name, checkinMessage: result.message, checkinStatus: result.messageType });
    return result;
  }
  
  // 5b. --- Check for automatic inactivity (more than 60 days overdue) ---
  if (paidUntilDate && differenceInDays(today, paidUntilDate) > 60) {
      const message = "Cuenta inactiva por falta de pago. Por favor, regulariza tu situación en recepción.";
      const result = { name: member.name, status: 'Inactivo', planName: memberPlanName, paidUntil: formatDate(latestPayment!.coveredPeriodEnd), message, messageType: "error" as const, isBirthday };
      await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
      await logAdminNotification({ dniSearched: dni, memberId: member.id, memberName: member.name, checkinMessage: result.message, checkinStatus: result.messageType });
      return result;
  }
  
  // 5c. --- Unpaid/Expired Payment Warning Logic ---
  const paidUntil = latestPayment ? formatDate(latestPayment.coveredPeriodEnd) : undefined;
  const warningReason = paidUntilDate ? `Tu último pago expiró el ${paidUntil}.` : `No encontramos un pago activo para tu plan.`;
  const message = `${warningReason} Por favor, regulariza tu situación en recepción.`;

  const result = { name: member.name, status: member.status, planName: memberPlanName, paidUntil, message, messageType: "warning" as const, isBirthday, isBonificado: member.subscriptionPlanId === BONIFICADO_PLAN_ID };

  await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: dni, statusShown: result.messageType, messageShown: result.message });
  await logAdminNotification({ dniSearched: dni, memberId: member.id, memberName: member.name, checkinMessage: result.message, checkinStatus: result.messageType });

  return result;
}

export async function processStaffClocking(memberId: string, type: 'entrada' | 'salida'): Promise<{ success: boolean, message: string }> {
  if (!db) {
    console.error("Database connection missing in processStaffClocking");
    return { success: false, message: "Error de conexión con la base de datos." };
  }
  
  try {
    const memberDoc = await getDoc(doc(db, MEMBERS_COLLECTION, memberId));
    if (!memberDoc.exists()) {
      return { success: false, message: "No se encontró el registro del recepcionista." };
    }
    
    const member = memberDoc.data() as AdminMember;
    const log: Omit<StaffAttendanceLog, 'id'> = {
      staffId: memberId,
      staffName: member.name,
      dni: member.dni || '',
      timestamp: new Date().toISOString(),
      type: type
    };
    
    // Attempt the write. Firestore rules allow create: if true.
    await addDoc(collection(db, STAFF_ATTENDANCE_COLLECTION), log);
    
    const logTypeMsg = type === 'entrada' ? 'ingreso' : 'egreso';
    return { 
      success: true, 
      message: `Registro de ${logTypeMsg} laboral exitoso para ${member.name.split(' ')[0]}.` 
    };
  } catch (error: any) {
    console.error("Detailed error in processStaffClocking (Server Action):", error.message, error.code);
    return { success: false, message: `Error de permisos o conexión al registrar asistencia laboral. Por favor, contacta al administrador.` };
  }
}

export async function processMemberAccessFromStaff(memberId: string): Promise<MemberDisplayInfo | { isError: true, message: string, messageType: 'info' | 'error' }> {
  if (!db) return { isError: true, message: "Error de base de datos", messageType: 'error' };
  const memberDoc = await getDoc(doc(db, MEMBERS_COLLECTION, memberId));
  if (!memberDoc.exists()) return { isError: true, message: "Miembro no encontrado", messageType: 'error' };
  
  const member = memberDoc.data() as AdminMember;
  return processCheckin(member.dni || '');
}
