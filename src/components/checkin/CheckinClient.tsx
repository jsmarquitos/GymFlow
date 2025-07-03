
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { v4 as uuidv4 } from 'uuid';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Loader2, CheckCircle, XCircle, AlertTriangle, CalendarClock, User, FileText, Star, Users2Icon } from "lucide-react";
import { formatDate, VIP_PLAN_ID, VIP_PLAN_NAME } from "@/lib/constants";
import type { AdminMember, CheckinLogEntry, MemberDisplayInfo, AdminNotificationEntry, AdminNotificationStatus } from "@/types";
import { cn } from "@/lib/utils";
import { findMemberByDni, findMemberById } from "@/app/checkin/actions";
import { useSubscriptionPlans } from "@/hooks/useSubscriptionPlans";
import { usePayments } from "@/hooks/usePayments";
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

const logCheckinEventToFirestore = async (logEntryData: Omit<CheckinLogEntry, 'logId' | 'timestamp'>) => {
  if (!db) {
    console.error("[CheckinClient] Firestore no está inicializado. No se puede guardar el registro de check-in.");
    return;
  }
  const newLogEntry: CheckinLogEntry = { ...logEntryData, logId: uuidv4(), timestamp: new Date().toISOString() };
  try {
    await addDoc(collection(db, CHECKIN_LOGS_COLLECTION), newLogEntry);
    console.log("[CheckinClient] Registro de check-in guardado en Firestore:", newLogEntry.logId);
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
    const docRef = await addDoc(collection(db, ADMIN_NOTIFICATIONS_COLLECTION), newNotificationEntry);
    console.log("[CheckinClient] Notificación para admin guardada en Firestore. Doc ID:", docRef.id);
  } catch (error) {
    console.error("[CheckinClient] Error guardando notificación para admin en Firestore:", error);
  }
};


interface CheckinClientProps {
  onVipCheckinStatusChange: (isVipActive: boolean) => void;
  onBirthdayStatusChange: (isBirthday: boolean) => void;
  onCheckinStatusChange: (status: MemberDisplayInfo['messageType'] | 'info' | 'idle') => void;
}

export function CheckinClient({ onVipCheckinStatusChange, onBirthdayStatusChange, onCheckinStatusChange }: CheckinClientProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [memberDisplayInfo, setMemberDisplayInfo] = useState<MemberDisplayInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resetTimerRef = useRef<NodeJS.Timeout | null>(null);
  const dniInputRef = useRef<HTMLInputElement>(null);

  const { plans, isLoading: isLoadingPlans, getPlanById } = useSubscriptionPlans();
  const { getPaymentsByMemberId, isLoading: isLoadingPayments } = usePayments();

  const form = useForm<CheckinFormValues>({
    resolver: zodResolver(checkinFormSchema),
    defaultValues: { dni: "" },
  });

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
    onVipCheckinStatusChange(false);
    onBirthdayStatusChange(false);
    onCheckinStatusChange('idle');
    focusDniInput();
  }, [form, onVipCheckinStatusChange, onBirthdayStatusChange, onCheckinStatusChange, focusDniInput]);

  useEffect(() => {
    if (memberDisplayInfo || error) {
      clearResetTimer();
      const duration = memberDisplayInfo?.isBirthday ? 8000 : 4000;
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


  const onSubmit: SubmitHandler<CheckinFormValues> = async (data) => {
    setIsSubmitting(true);
    setMemberDisplayInfo(null);
    setError(null);
    clearResetTimer();
    onVipCheckinStatusChange(false);
    onBirthdayStatusChange(false);
    onCheckinStatusChange('idle');

    await new Promise(resolve => setTimeout(resolve, 700));

    const member = await findMemberByDni(data.dni);

    if (!member) {
      const errorMessage = "DNI no encontrado. Por favor, verifica el número o consulta en recepción.";
      setError(errorMessage);
      setIsSubmitting(false);
      onCheckinStatusChange('info');
      await logCheckinEventToFirestore({ dniSearched: data.dni, statusShown: 'info', messageShown: errorMessage });
      await logAdminNotificationToFirestore({
          dniSearched: data.dni,
          checkinMessage: errorMessage,
          checkinStatus: 'info'
      });
      return;
    }

    // --- Main Logic Flow ---
    let displayInfo: MemberDisplayInfo | null = null;
    
    // Priority 1: Birthday
    const today = new Date();
    const todayMonthDay = `${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const memberBirthMonthDay = member.birthDate ? member.birthDate.substring(5) : null;
    const isBirthday = !!(member.birthDate && todayMonthDay === memberBirthMonthDay);

    if (isBirthday) {
      onBirthdayStatusChange(true);
      const planName = member.subscriptionPlanId ? getPlanById(member.subscriptionPlanId)?.name : 'Sin Plan';
      displayInfo = {
        name: member.name,
        status: member.status,
        planName: planName,
        message: `¡Feliz Cumpleaños, ${member.name.split(" ")[0]}! Te deseamos un hermoso día.`,
        messageType: "success",
        isBirthday: true,
      };
    } else {
      // Priority 2: Direct VIP Member
      if (member.subscriptionPlanId === VIP_PLAN_ID) {
        onVipCheckinStatusChange(true);
        displayInfo = {
          name: member.name,
          status: member.status,
          planName: getPlanById(VIP_PLAN_ID)?.name || VIP_PLAN_NAME,
          message: `¡Acceso V.I.P. Concedido, ${member.name.split(" ")[0]}! Disfruta de tus beneficios.`,
          messageType: "success",
          isVip: true,
        };
      } 
      // Priority 3: Dependent Member (could be VIP dependent or regular family plan dependent)
      else if (member.primaryMemberId) {
        const primaryMember = await findMemberById(member.primaryMemberId);
        if (primaryMember) {
          // Check if primary member is VIP
          if (primaryMember.subscriptionPlanId === VIP_PLAN_ID) {
            onVipCheckinStatusChange(true);
            displayInfo = {
              name: member.name,
              status: member.status,
              planName: `Adherente V.I.P. (de ${primaryMember.name})`,
              message: `¡Acceso V.I.P. (Adherente) Concedido! Beneficios a través de ${primaryMember.name}.`,
              messageType: "success",
              isVip: true,
              isDependent: true,
              primaryMemberName: primaryMember.name,
            };
          } else {
            // Regular family plan dependent logic
            const primaryPlan = primaryMember.subscriptionPlanId ? getPlanById(primaryMember.subscriptionPlanId) : null;
            if (primaryPlan && primaryPlan.isFamilyPlan) {
              const primaryMemberPayments = getPaymentsByMemberId(primaryMember.id).filter(p => p.status === "Pagado").sort((a, b) => new Date(b.coveredPeriodEnd).getTime() - new Date(a.coveredPeriodEnd).getTime());
              const latestPrimaryValidPayment = primaryMemberPayments[0] || null;
              const primaryPaidUntilDate = latestPrimaryValidPayment ? new Date(latestPrimaryValidPayment.coveredPeriodEnd + 'T00:00:00') : null;
              const todayDate = new Date(); todayDate.setHours(0, 0, 0, 0);

              if (primaryMember.status === "Activo" && primaryPaidUntilDate && primaryPaidUntilDate >= todayDate) {
                if (member.status === "Activo") {
                  displayInfo = { name: member.name, status: member.status, planName: `Adherente (Plan Familiar de ${primaryMember.name})`, message: `¡Bienvenido/a, ${member.name.split(" ")[0]}! Acceso concedido como adherente.`, messageType: "success", isDependent: true, primaryMemberName: primaryMember.name };
                } else {
                  displayInfo = { name: member.name, status: member.status, planName: `Adherente (Plan Familiar de ${primaryMember.name})`, message: `Tu cuenta de adherente está ${member.status.toLowerCase()}. Consulta en recepción.`, messageType: "error", isDependent: true, primaryMemberName: primaryMember.name };
                }
              } else {
                 const reason = (primaryMember.status !== "Activo") ? `El titular no está activo.` : !primaryPaidUntilDate ? `El titular no tiene pagos.` : `El pago del titular expiró.`;
                displayInfo = { name: member.name, status: member.status, planName: `Adherente (Plan Familiar de ${primaryMember.name})`, message: `El Plan Familiar del titular no está al día. ${reason}`, messageType: "warning", isDependent: true, primaryMemberName: primaryMember.name };
              }
            } else {
              displayInfo = { name: member.name, status: member.status, planName: "Adherente (Sin plan familiar)", message: `Tu titular (${primaryMember.name}) no tiene un Plan Familiar activo.`, messageType: "warning", isDependent: true, primaryMemberName: primaryMember.name };
            }
          }
        } else {
          displayInfo = { name: member.name, status: member.status, planName: "Adherente (Error)", message: "Error al verificar tu estado. No se encontró el titular.", messageType: "error", isDependent: true };
        }
      } 
      // Priority 4: Regular, non-dependent member
      else {
        const memberPlanName = member.subscriptionPlanId ? getPlanById(member.subscriptionPlanId)?.name : 'Sin Plan';
        const memberPayments = getPaymentsByMemberId(member.id).filter(p => p.status === "Pagado").sort((a, b) => new Date(b.coveredPeriodEnd).getTime() - new Date(a.coveredPeriodEnd).getTime());
        const latestValidPayment = memberPayments[0] || null;
        const paidUntil = latestValidPayment ? formatDate(latestValidPayment.coveredPeriodEnd) : undefined;
        const paidUntilDate = latestValidPayment ? new Date(latestValidPayment.coveredPeriodEnd + 'T00:00:00') : null;
        const todayDate = new Date(); todayDate.setHours(0, 0, 0, 0);

        if (member.status === "Activo") {
          if (paidUntilDate && paidUntilDate >= todayDate) {
            displayInfo = { name: member.name, status: member.status, planName: memberPlanName, paidUntil, message: `¡Bienvenido/a de nuevo, ${member.name.split(" ")[0]}!`, messageType: "success" };
          } else if (paidUntilDate) {
            displayInfo = { name: member.name, status: member.status, planName: memberPlanName, paidUntil, message: `Tu último pago cubrió hasta el ${paidUntil}. Por favor, regulariza tu situación.`, messageType: "warning" };
          } else {
            displayInfo = { name: member.name, status: member.status, planName: memberPlanName, paidUntil, message: `No encontramos un pago activo para tu plan. Por favor, consulta en recepción.`, messageType: "warning" };
          }
        } else {
          const message = member.status === "Suspendido" ? `Acceso denegado. Tu cuenta está suspendida.` : `Tu cuenta está inactiva.`;
          displayInfo = { name: member.name, status: member.status, planName: memberPlanName, paidUntil, message: `${message} Por favor, consulta en recepción.`, messageType: "error" };
        }
      }
    }
    
    if (displayInfo) {
      onCheckinStatusChange(displayInfo.messageType);
      setMemberDisplayInfo(displayInfo);
      
      const statusForLog = displayInfo.isBirthday ? 'success' : displayInfo.messageType;
      await logCheckinEventToFirestore({
        memberId: member.id, memberName: member.name, dniSearched: data.dni, statusShown: statusForLog, messageShown: displayInfo.message
      });
      await logAdminNotificationToFirestore({
        dniSearched: data.dni, memberId: member.id, memberName: member.name, checkinMessage: displayInfo.message, checkinStatus: statusForLog
      });
    }
    setIsSubmitting(false);
  };

  const getStatusColor = (status: MemberDisplayInfo["messageType"], isVip?: boolean, isBirthday?: boolean) => {
    if (isBirthday) return 'text-yellow-800 dark:text-yellow-100';
    if (isVip) return 'text-yellow-800 dark:text-yellow-100';
    if (status === "success") return "text-green-700 dark:text-green-300";
    if (status === "warning") return "text-orange-700 dark:text-orange-300";
    if (status === "error") return "text-red-700 dark:text-red-300";
    return "text-foreground";
  };

  const getStatusIconElement = (status: MemberDisplayInfo["messageType"], isVip?: boolean, isDependent?: boolean, isBirthday?: boolean) => {
    const iconSize = "h-20 w-20";
    if (isBirthday) return <Star className={cn(iconSize, "mx-auto text-yellow-400 fill-yellow-500")} />;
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

  if (isLoadingPlans || isLoadingPayments) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[calc(100vh-0px)] p-2 sm:p-4">
        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
        <p className="text-lg text-muted-foreground">Cargando datos del sistema...</p>
      </div>
    );
  }

  return (
    <div className="w-full">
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
                memberDisplayInfo.isBirthday ? 'bg-yellow-100/80 dark:bg-yellow-700/50 border-yellow-500' :
                memberDisplayInfo.isVip ? 'bg-gray-200/80 dark:bg-gray-800/50 border-yellow-500' :
                memberDisplayInfo.messageType === 'success' ? 'bg-green-100/70 dark:bg-green-700/40 border-green-500' :
                memberDisplayInfo.messageType === 'warning' ? 'bg-orange-100/70 dark:bg-orange-700/40 border-orange-500' :
                memberDisplayInfo.messageType === 'error' ? 'bg-red-100/70 dark:bg-red-700/40 border-red-500' :
                'bg-background/70'
              )}>
                <CardHeader className="pb-3 pt-4 px-5">
                  <CardTitle className={cn("text-2xl flex items-center",
                    memberDisplayInfo.isBirthday ? 'text-yellow-800 dark:text-amber-200' :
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
                   memberDisplayInfo.isBirthday ? 'text-yellow-900 dark:text-amber-100' :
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
                        memberDisplayInfo.isBirthday ? 'bg-yellow-500' :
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
