
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { v4 as uuidv4 } from 'uuid';
import Confetti from 'react-confetti';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Loader2, CheckCircle, XCircle, AlertTriangle, CalendarClock, User, FileText, Star, Users2Icon, PartyPopper } from "lucide-react";
import { formatDate, VIP_PLAN_ID, VIP_PLAN_NAME } from "@/lib/constants";
import type { AdminMember, CheckinLogEntry, MemberDisplayInfo, AdminNotificationEntry } from "@/types";
import { cn } from "@/lib/utils";
import { findMemberByDni, findMemberById, getPlanByIdAction, getPaymentsByMemberIdAction, countMemberCheckinWarnings, suspendMemberAccount } from "@/app/checkin/actions";
import { db } from '@/lib/firebaseConfig';
import { collection, addDoc } from 'firebase/firestore';

const checkinFormSchema = z.object({
  dni: z.string()
    .min(1, "El DNI es requerido.")
    .regex(/^\d+$/, "El DNI solo debe contener números.")
    .length(8, "El DNI debe tener exactamente 8 dígitos."),
});

type CheckinFormValues = z.infer<typeof checkinFormSchema>;

const CHECKIN_LOGS_COLLECTION = 'checkinLogs';
const ADMIN_NOTIFICATIONS_COLLECTION = 'adminNotifications';
const SUSPENSION_THRESHOLD = 2; // Suspend on the 3rd warning (0, 1, then 2)

const logCheckinEventToFirestore = async (logEntryData: Omit<CheckinLogEntry, 'logId' | 'timestamp'>) => {
  if (!db) {
    console.error("[CheckinClient] Firestore no está inicializado. No se puede guardar el registro de check-in.");
    return;
  }
  const newLogEntry: CheckinLogEntry = { ...logEntryData, logId: uuidv4(), timestamp: new Date().toISOString() };
  try {
    const newDocRef = await addDoc(collection(db, CHECKIN_LOGS_COLLECTION), newLogEntry);
    console.log(`[CheckinClient] Registro de check-in guardado en Firestore: ${newLogEntry.logId}`);
  } catch (error) {
    console.error("[CheckinClient] Error guardando registro de check-in en Firestore", error);
  }
};

const logAdminNotificationToFirestore = async (notificationData: Omit<AdminNotificationEntry, 'id' | 'timestamp' | 'notifiedAdmin'>) => {
  if (!db) {
    console.error("[CheckinClient] Firestore no está inicializado. No se puede guardar la notificación para el admin.");
    return;
  }
  const newNotificationEntry: AdminNotificationEntry = {
    ...notificationData,
    timestamp: new Date().toISOString(),
    notifiedAdmin: false
  };
  try {
    const newDocRef = await addDoc(collection(db, ADMIN_NOTIFICATIONS_COLLECTION), newNotificationEntry);
    console.log(`[CheckinClient] Notificación para admin guardada en Firestore. Doc ID: ${newDocRef.id}`);
  } catch (error) {
    console.error("[CheckinClient] Error guardando notificación para admin en Firestore:", error);
  }
};

interface CheckinClientProps {
  onVipCheckinStatusChange: (isVipActive: boolean) => void;
  onCheckinStatusChange: (status: MemberDisplayInfo['messageType'] | 'info' | 'idle') => void;
  onBirthdayCheckinStatusChange: (isBirthday: boolean) => void;
}

export function CheckinClient({ onVipCheckinStatusChange, onCheckinStatusChange, onBirthdayCheckinStatusChange }: CheckinClientProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [memberDisplayInfo, setMemberDisplayInfo] = useState<MemberDisplayInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resetTimerRef = useRef<NodeJS.Timeout | null>(null);
  const dniInputRef = useRef<HTMLInputElement>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [windowSize, setWindowSize] = useState<{ width: number | undefined, height: number | undefined }>({
    width: undefined,
    height: undefined,
  });

  const form = useForm<CheckinFormValues>({
    resolver: zodResolver(checkinFormSchema),
    defaultValues: {
      dni: "",
    },
  });

  useEffect(() => {
    function handleResize() {
      setWindowSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    }
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const clearResetTimer = () => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  };

  const focusDniInput = useCallback(() => {
    requestAnimationFrame(() => {
      dniInputRef.current?.focus();
      dniInputRef.current?.select();
    });
  }, []);

  const handleClear = useCallback(() => {
    clearResetTimer();
    form.reset({ dni: "" });
    setMemberDisplayInfo(null);
    setError(null);
    setIsSubmitting(false);
    setShowConfetti(false);
    onVipCheckinStatusChange(false);
    onBirthdayCheckinStatusChange(false);
    onCheckinStatusChange('idle');
    focusDniInput();
  }, [form, onVipCheckinStatusChange, onBirthdayCheckinStatusChange, onCheckinStatusChange, focusDniInput]);

  useEffect(() => {
    if (memberDisplayInfo || error) {
      clearResetTimer();
      const duration = memberDisplayInfo?.isBirthday ? 7000 : 4000;
      resetTimerRef.current = setTimeout(() => {
        handleClear();
      }, duration);
    }
    return () => {
      clearResetTimer();
    };
  }, [memberDisplayInfo, error, handleClear]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (!memberDisplayInfo && !error && !isSubmitting) {
          focusDniInput();
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [memberDisplayInfo, error, isSubmitting, focusDniInput]);

  const getCheckinStatus = async (member: AdminMember): Promise<MemberDisplayInfo> => {
    
    const isTodayBirthday = (birthDateString: string | null | undefined): boolean => {
      if (!birthDateString) return false;
      try {
        const today = new Date();
        const birthDate = new Date(`${birthDateString}T00:00:00`);
        return today.getMonth() === birthDate.getMonth() && today.getDate() === birthDate.getDate();
      } catch (e) {
        console.error("Error parsing birth date:", birthDateString, e);
        return false;
      }
    };

    const determineAccessStatus = async (): Promise<MemberDisplayInfo> => {
      const firstName = member.name.trim().split(" ")[0];

      if (member.subscriptionPlanId === VIP_PLAN_ID) {
        if (member.status !== "Activo") {
          const message = member.status === "Suspendido" ? `Acceso V.I.P. denegado. Tu cuenta está suspendida.` : `Tu cuenta V.I.P. está inactiva.`;
          return { name: member.name, status: member.status, planName: VIP_PLAN_NAME, message: `${message} Consulta en recepción.`, messageType: "error", isVip: true };
        }
        return { name: member.name, status: member.status, planName: VIP_PLAN_NAME, message: `¡Acceso V.I.P. Concedido, ${firstName}!`, messageType: "success", isVip: true };
      }

      if (member.primaryMemberId) {
        const primaryMember = await findMemberById(member.primaryMemberId);
        if (!primaryMember) return { name: member.name, status: member.status, planName: "Adherente (Error)", message: "Error al verificar. No se encontró el titular.", messageType: "error", isDependent: true };

        if (primaryMember.subscriptionPlanId === VIP_PLAN_ID) {
          if (primaryMember.status !== "Activo") return { name: member.name, status: member.status, planName: `Adherente V.I.P.`, message: `El titular V.I.P. (${primaryMember.name}) no se encuentra activo.`, messageType: "error", isVip: true, isDependent: true, primaryMemberName: primaryMember.name };
          if (member.status !== "Activo") return { name: member.name, status: member.status, planName: `Adherente V.I.P.`, message: `Tu cuenta de adherente V.I.P. está ${member.status.toLowerCase()}. Consulta en recepción.`, messageType: "error", isVip: true, isDependent: true, primaryMemberName: primaryMember.name };
          return { name: member.name, status: member.status, planName: `Adherente V.I.P.`, message: `¡Acceso Concedido! Beneficios a través de ${primaryMember.name}.`, messageType: "success", isVip: true, isDependent: true, primaryMemberName: primaryMember.name };
        }
        
        const primaryPlan = primaryMember.subscriptionPlanId ? await getPlanByIdAction(primaryMember.subscriptionPlanId) : null;
        if (!primaryPlan || !primaryPlan.isFamilyPlan) return { name: member.name, status: member.status, planName: "Adherente", message: `Tu titular (${primaryMember.name}) no tiene un Plan Familiar activo.`, messageType: "warning", isDependent: true, primaryMemberName: primaryMember.name };

        const payments = (await getPaymentsByMemberIdAction(primaryMember.id)).filter(p => p.status === "Pagado").sort((a, b) => new Date(b.coveredPeriodEnd).getTime() - new Date(a.coveredPeriodEnd).getTime());
        const latestPayment = payments[0] || null;
        const paidUntilDate = latestPayment ? new Date(latestPayment.coveredPeriodEnd + 'T00:00:00') : null;
        const today = new Date(); today.setHours(0, 0, 0, 0);

        if (primaryMember.status === "Activo" && paidUntilDate && paidUntilDate >= today) {
          return member.status === "Activo"
            ? { name: member.name, status: member.status, planName: `Adherente (${primaryPlan.name})`, message: `¡Bienvenido/a, ${firstName}!`, messageType: "success", isDependent: true, primaryMemberName: primaryMember.name }
            : { name: member.name, status: member.status, planName: `Adherente (${primaryPlan.name})`, message: `Tu cuenta de adherente está ${member.status.toLowerCase()}. Consulta en recepción.`, messageType: "error", isDependent: true, primaryMemberName: primaryMember.name };
        } else {
          const reason = primaryMember.status !== "Activo" ? "El titular no está activo." : !paidUntilDate ? "El titular no tiene pagos." : "El pago del titular expiró.";
          return { name: member.name, status: member.status, planName: `Adherente (${primaryPlan.name})`, message: `El Plan Familiar del titular no está al día. ${reason}`, messageType: "warning", isDependent: true, primaryMemberName: primaryMember.name };
        }
      }

      // Logic for individual members (not VIP, not dependent)
      const plan = member.subscriptionPlanId ? await getPlanByIdAction(member.subscriptionPlanId) : null;
      const memberPlanName = plan ? plan.name : 'Sin Plan';
      const payments = (await getPaymentsByMemberIdAction(member.id)).filter(p => p.status === "Pagado").sort((a, b) => new Date(b.coveredPeriodEnd).getTime() - new Date(a.coveredPeriodEnd).getTime());
      const latestPayment = payments[0] || null;
      const paidUntil = latestPayment ? formatDate(latestPayment.coveredPeriodEnd) : undefined;
      const paidUntilDate = latestPayment ? new Date(latestPayment.coveredPeriodEnd + 'T00:00:00') : null;
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // 1. Handle non-active members first. This is a hard stop.
      if (member.status !== "Activo") {
        const message = member.status === "Suspendido" ? "Acceso denegado. Tu cuenta está suspendida." : "Tu cuenta está inactiva.";
        return { name: member.name, status: member.status, planName: memberPlanName, paidUntil, message: `${message} Consulta en recepción.`, messageType: "error" };
      }

      // 2. Handle successful check-in.
      if (paidUntilDate && paidUntilDate >= today) {
        return { name: member.name, status: member.status, planName: memberPlanName, paidUntil, message: `¡Bienvenido/a de nuevo, ${firstName}!`, messageType: "success" };
      }
      
      // 3. If not successful, it's a warning/suspension scenario.
      const warningCount = await countMemberCheckinWarnings(member.id);

      if (warningCount >= SUSPENSION_THRESHOLD) {
        await suspendMemberAccount(member.id);
        return { name: member.name, status: 'Suspendido', planName: memberPlanName, paidUntil, message: "Acceso denegado. Cuenta suspendida por falta de pago. Por favor, regulariza tu situación.", messageType: "error" };
      }

      // 4. If not suspended yet, issue a clear warning with a count.
      const warningReason = paidUntilDate ? `Tu último pago expiró el ${paidUntil}.` : `No encontramos un pago activo para tu plan.`;
      
      return { 
        name: member.name, 
        status: member.status, 
        planName: memberPlanName, 
        paidUntil, 
        message: `${warningReason} Aviso ${warningCount + 1} de ${SUSPENSION_THRESHOLD + 1}.`, 
        messageType: "warning" 
      };
    };

    const accessInfo = await determineAccessStatus();
    const isBirthday = isTodayBirthday(member.birthDate);
    const firstName = member.name.trim().split(" ")[0];

    if (isBirthday && accessInfo.messageType === 'success') {
        return {
            ...accessInfo,
            isBirthday: true,
            message: `¡Feliz cumpleaños, ${firstName}! Te deseamos un hermoso día.`,
        };
    }

    return { ...accessInfo, isBirthday: false };
  };

  const onSubmit: SubmitHandler<CheckinFormValues> = async (data) => {
    setIsSubmitting(true);
    setMemberDisplayInfo(null);
    setError(null);
    clearResetTimer();
    onVipCheckinStatusChange(false);
    onBirthdayCheckinStatusChange(false);
    onCheckinStatusChange('idle');

    await new Promise(resolve => setTimeout(resolve, 700));

    const member = await findMemberByDni(data.dni);

    if (!member) {
      const errorMessage = "DNI no encontrado. Por favor, verifica el número o consulta en recepción.";
      setError(errorMessage);
      setIsSubmitting(false);
      onCheckinStatusChange('info');
      await logCheckinEventToFirestore({ dniSearched: data.dni, statusShown: 'info', messageShown: errorMessage });
      await logAdminNotificationToFirestore({ dniSearched: data.dni, checkinMessage: errorMessage, checkinStatus: 'info' });
      return;
    }

    const displayInfo = await getCheckinStatus(member);
    
    onVipCheckinStatusChange(!!displayInfo.isVip);
    onBirthdayCheckinStatusChange(!!displayInfo.isBirthday);
    if(displayInfo.isBirthday) {
      setShowConfetti(true);
    }
    onCheckinStatusChange(displayInfo.messageType);
    setMemberDisplayInfo(displayInfo);
    
    await logCheckinEventToFirestore({
      memberId: member.id, memberName: member.name, dniSearched: data.dni, statusShown: displayInfo.messageType, messageShown: displayInfo.message
    });
    await logAdminNotificationToFirestore({
      dniSearched: data.dni, memberId: member.id, memberName: member.name, checkinMessage: displayInfo.message, checkinStatus: displayInfo.messageType
    });
    setIsSubmitting(false);
    form.reset({ dni: "" });
  };


  const getStatusColor = (status: MemberDisplayInfo["messageType"], isVip?: boolean, isBirthday?: boolean) => {
    if (isBirthday) return 'text-yellow-500 dark:text-yellow-300';
    if (isVip) return 'text-yellow-800 dark:text-yellow-100';
    if (status === "success") return "text-green-700 dark:text-green-300";
    if (status === "warning") return "text-orange-700 dark:text-orange-300";
    if (status === "error") return "text-red-700 dark:text-red-300";
    return "text-foreground";
  };

  const getStatusIconElement = (status: MemberDisplayInfo["messageType"], isVip?: boolean, isDependent?: boolean, isBirthday?: boolean) => {
    const iconSize = "h-20 w-20";
    if (isBirthday) return <PartyPopper className={cn(iconSize, "mx-auto")} />;
    if (isVip) return <Star className={cn(iconSize, "mx-auto")} />;
    if (isDependent && status === "success") return <Users2Icon className={cn(iconSize, "mx-auto")} />;
    if (status === "success") return <CheckCircle className={cn(iconSize, "mx-auto")} />;
    if (status === "warning") return <AlertTriangle className={cn(iconSize, "mx-auto")} />;
    if (status === "error") return <XCircle className={cn(iconSize, "mx-auto")} />;
    return null;
  };

  const handleDniChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;
    form.setValue('dni', value, { shouldValidate: true });
    if (value.length === 8 && !isSubmitting && !memberDisplayInfo && !error) {
      checkinFormSchema.shape.dni.safeParse(value).success && form.handleSubmit(onSubmit)();
    }
  };

  return (
    <div className="w-full">
      {showConfetti && <Confetti width={windowSize.width} height={windowSize.height} recycle={false} onConfettiComplete={() => setShowConfetti(false)} />}
      <Card className="shadow-2xl bg-background/80 backdrop-blur-sm">
        <CardContent className="p-6">
          {!memberDisplayInfo && !error && (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                <FormField
                  control={form.control}
                  name="dni"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input
                          ref={dniInputRef}
                          type="text"
                          inputMode="numeric"
                          pattern="\\d*"
                          placeholder="Ingresá tu DNI"
                          className="text-4xl placeholder:text-4xl sm:text-5xl sm:placeholder:text-5xl p-8 text-center h-auto rounded-lg shadow-inner text-foreground focus:placeholder:text-transparent"
                          {...field}
                          onChange={handleDniChange}
                          maxLength={8}
                          autoFocus
                        />
                      </FormControl>
                      <FormMessage className="text-center text-lg mt-2" />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full text-xl sm:text-2xl py-6 rounded-lg font-bold text-primary-foreground bg-primary hover:bg-primary/90"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <> <Loader2 className="mr-3 h-8 w-8 animate-spin" /> Verificando... </>
                  ) : ( "Acceder" )}
                </Button>
              </form>
            </Form>
          )}

          {error && !memberDisplayInfo && (
            <div className="text-center space-y-6 py-8">
              <XCircle className="h-24 w-24 mx-auto text-red-700 dark:text-red-300" />
              <p className="text-4xl font-semibold text-red-700 dark:text-red-300">Error en Check-in</p>
              <p className="text-lg text-muted-foreground">{error}</p>
            </div>
          )}

          {memberDisplayInfo && (
            <div className={cn("text-center space-y-4 p-4 rounded-lg transition-colors duration-300")}>
              <div className={cn("mb-5", getStatusColor(memberDisplayInfo.messageType, memberDisplayInfo.isVip, memberDisplayInfo.isBirthday))}>
                {getStatusIconElement(memberDisplayInfo.messageType, memberDisplayInfo.isVip, memberDisplayInfo.isDependent, memberDisplayInfo.isBirthday)}
              </div>
              <p className={cn("text-3xl font-bold", getStatusColor(memberDisplayInfo.messageType, memberDisplayInfo.isVip, memberDisplayInfo.isBirthday))}>{memberDisplayInfo.message}</p>
              <Card className={cn("text-left mt-6 shadow-md",
                memberDisplayInfo.isBirthday ? 'bg-yellow-100/70 dark:bg-yellow-800/30 border-yellow-500' :
                memberDisplayInfo.isVip ? 'bg-gray-200/80 dark:bg-gray-800/50 border-yellow-500' :
                memberDisplayInfo.messageType === 'success' ? 'bg-green-100/70 dark:bg-green-700/40 border-green-500' :
                memberDisplayInfo.messageType === 'warning' ? 'bg-orange-100/70 dark:bg-orange-700/40 border-orange-500' :
                memberDisplayInfo.messageType === 'error' ? 'bg-red-100/70 dark:bg-red-700/40 border-red-500' :
                'bg-background/70'
              )}>
                <CardHeader className="pb-3 pt-4 px-5">
                  <CardTitle className={cn("text-2xl flex items-center",
                    memberDisplayInfo.isBirthday ? 'text-yellow-700 dark:text-yellow-200' :
                    memberDisplayInfo.isVip ? 'text-yellow-400 dark:text-amber-200' :
                    memberDisplayInfo.messageType === 'success' ? 'text-green-800 dark:text-green-200' :
                    memberDisplayInfo.messageType === 'warning' ? 'text-orange-800 dark:text-orange-200' :
                    memberDisplayInfo.messageType === 'error' ? 'text-red-800 dark:text-red-200' :
                    'text-primary'
                  )}>
                     <User className="mr-2.5 h-6 w-6" /> {memberDisplayInfo.name}
                  </CardTitle>
                </CardHeader>
                <CardContent className={cn("space-y-2 text-lg px-5 pb-5",
                   memberDisplayInfo.isBirthday ? 'text-yellow-800 dark:text-yellow-100' :
                   memberDisplayInfo.isVip ? 'text-gray-900 dark:text-gray-100' :
                   memberDisplayInfo.messageType === 'success' ? 'text-green-900 dark:text-green-100' :
                   memberDisplayInfo.messageType === 'warning' ? 'text-orange-900 dark:text-orange-100' :
                   memberDisplayInfo.messageType === 'error' ? 'text-red-900 dark:text-red-100' :
                   ''
                )}>
                  <div className="flex items-center">
                    <FileText className="mr-2.5 h-5 w-5 text-muted-foreground" />
                    <strong>Plan:</strong> <span className="ml-1.5">{memberDisplayInfo.planName || "N/A"}</span>
                  </div>
                  <div className="flex items-center">
                    <span className={cn("mr-2.5 p-1 rounded-full h-3 w-3 inline-block",
                      memberDisplayInfo.status === 'Activo' ? (
                        memberDisplayInfo.messageType === 'success' ? 'bg-green-500' :
                        'bg-gray-500'
                      ) : memberDisplayInfo.status === 'Inactivo' ? 'bg-gray-500' : 'bg-red-500',
                    )}></span>
                    <strong>Estado:</strong> <span className="ml-1.5">{memberDisplayInfo.status}</span>
                  </div>
                  {!memberDisplayInfo.isVip && !memberDisplayInfo.isDependent && memberDisplayInfo.paidUntil && (
                    <div className="flex items-center">
                        <CalendarClock className="mr-2.5 h-5 w-5 text-muted-foreground" />
                        <strong>Pagado hasta:</strong> <span className="ml-1.5">{memberDisplayInfo.paidUntil}</span>
                    </div>
                  )}
                   {memberDisplayInfo.isDependent && memberDisplayInfo.primaryMemberName && (
                    <div className="flex items-center text-base text-muted-foreground pt-1.5">
                        <Users2Icon className="mr-2 h-4 w-4" />
                        <span>Titular: {memberDisplayInfo.primaryMemberName}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
