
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
import { Loader2, CheckCircle, XCircle, AlertTriangle, CalendarClock, User, FileText, RefreshCw, Star, Users2Icon } from "lucide-react";
import { formatDate, VIP_PLAN_ID, VIP_PLAN_NAME, FAMILY_PLAN_ID } from "@/lib/constants";
import type { AdminMember, CheckinLogEntry, SubscriptionPlan, MemberDisplayInfo } from "@/types";
import { cn } from "@/lib/utils";
import { useMembers } from "@/hooks/useMembers";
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

const logCheckinEventToFirestore = async (logEntryData: Omit<CheckinLogEntry, 'logId' | 'timestamp'>) => {
  if (!db) {
    console.error("Firestore no está inicializado. No se puede guardar el registro de check-in.");
    return;
  }
  const newLogEntry: CheckinLogEntry = { ...logEntryData, logId: uuidv4(), timestamp: new Date().toISOString() };
  try {
    await addDoc(collection(db, CHECKIN_LOGS_COLLECTION), newLogEntry);
    console.log("Registro de check-in guardado en Firestore:", newLogEntry.logId);
  } catch (error) {
    console.error("Error guardando registro de check-in en Firestore", error);
  }
};

interface CheckinClientProps {
  onVipCheckinStatusChange: (isVipActive: boolean) => void;
  onCheckinStatusChange: (status: MemberDisplayInfo['messageType'] | 'info' | 'idle') => void; // Added 'info' for DNI not found
}

export function CheckinClient({ onVipCheckinStatusChange, onCheckinStatusChange }: CheckinClientProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [memberDisplayInfo, setMemberDisplayInfo] = useState<MemberDisplayInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resetTimerRef = useRef<NodeJS.Timeout | null>(null);

  const { getMemberByDni, getMemberById, isLoading: isLoadingMembers } = useMembers();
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

  const handleClear = useCallback(() => {
    clearResetTimer();
    form.reset({ dni: "" });
    setMemberDisplayInfo(null);
    setError(null);
    setIsSubmitting(false);
    onVipCheckinStatusChange(false);
    onCheckinStatusChange('idle'); // Report idle status
  }, [form, onVipCheckinStatusChange, onCheckinStatusChange]);

  useEffect(() => {
    if (memberDisplayInfo || error) {
      clearResetTimer();
      resetTimerRef.current = setTimeout(() => {
        handleClear();
      }, 5000); // Timer ajustado a 5 segundos
    }
    return () => {
      clearResetTimer();
    };
  }, [memberDisplayInfo, error, handleClear]);

  const onSubmit: SubmitHandler<CheckinFormValues> = async (data) => {
    setIsSubmitting(true);
    setMemberDisplayInfo(null);
    setError(null);
    clearResetTimer();
    onVipCheckinStatusChange(false);
    onCheckinStatusChange('idle'); // Start with idle

    await new Promise(resolve => setTimeout(resolve, 700));

    const member = getMemberByDni(data.dni);

    if (!member) {
      const errorMessage = "DNI no encontrado. Por favor, verifica el número o consulta en recepción.";
      setError(errorMessage);
      setIsSubmitting(false);
      onCheckinStatusChange('info'); // Report 'info' for DNI not found
      await logCheckinEventToFirestore({ dniSearched: data.dni, statusShown: 'info', messageShown: errorMessage });
      return;
    }

    let displayInfo: MemberDisplayInfo | null = null;
    let memberPlanName: string | undefined = "Sin Plan";
    let isVipMember = false;

    if (member.subscriptionPlanId) {
      const ownPlan = getPlanById(member.subscriptionPlanId);
      if (ownPlan) {
        memberPlanName = ownPlan.name;
        const isVipById = ownPlan.id === VIP_PLAN_ID;
        const isVipByName = ownPlan.name && VIP_PLAN_NAME && ownPlan.name.trim() === VIP_PLAN_NAME.trim();
        if (isVipById || isVipByName) {
          isVipMember = true;
        }
      } else {
        memberPlanName = "Plan Desconocido";
      }
    }

    if (isVipMember) {
      onVipCheckinStatusChange(true); // This will trigger VIP background from parent
      displayInfo = {
        name: member.name,
        status: member.status,
        planName: memberPlanName,
        message: `¡Acceso V.I.P. Concedido, ${member.name.split(" ")[0]}! Disfruta de tus beneficios exclusivos.`,
        messageType: "success", // Even for VIP, messageType is 'success'
        isVip: true,
      };
      onCheckinStatusChange('success'); // Report general success for VIP
    } else if (member.primaryMemberId) {
      const primaryMember = getMemberById(member.primaryMemberId);
      if (primaryMember) {
        const primaryPlan = primaryMember.subscriptionPlanId ? getPlanById(primaryMember.subscriptionPlanId) : null;

        if (primaryPlan && primaryPlan.isFamilyPlan) {
          const primaryMemberPayments = getPaymentsByMemberId(primaryMember.id)
            .filter(p => p.status === "Pagado")
            .sort((a, b) => new Date(b.coveredPeriodEnd).getTime() - new Date(a.coveredPeriodEnd).getTime());
          const latestPrimaryValidPayment = primaryMemberPayments.length > 0 ? primaryMemberPayments[0] : null;
          const primaryPaidUntilDate = latestPrimaryValidPayment ? new Date(latestPrimaryValidPayment.coveredPeriodEnd) : null;
          const today = new Date(); today.setHours(0, 0, 0, 0);

          if (primaryMember.status === "Activo" && primaryPaidUntilDate && primaryPaidUntilDate >= today) {
            if (member.status === "Activo") {
              displayInfo = {
                name: member.name,
                status: member.status,
                planName: `Adherente (Plan Familiar de ${primaryMember.name})`,
                message: `¡Bienvenido/a, ${member.name.split(" ")[0]}! Acceso concedido como adherente de ${primaryMember.name}.`,
                messageType: "success",
                isDependent: true,
                primaryMemberName: primaryMember.name,
              };
            } else { 
              displayInfo = {
                name: member.name,
                status: member.status,
                planName: `Adherente (Plan Familiar de ${primaryMember.name})`,
                message: `Tu cuenta de adherente (${member.name}) está ${member.status.toLowerCase()}. Consulta en recepción.`,
                messageType: "error",
                isDependent: true,
                primaryMemberName: primaryMember.name,
              };
            }
          } else { 
            displayInfo = {
              name: member.name,
              status: member.status,
              planName: `Adherente (Plan Familiar de ${primaryMember.name})`,
              message: `El Plan Familiar de ${primaryMember.name} (titular) no está activo o al día. Por favor, consulta en recepción.`,
              messageType: "warning",
              isDependent: true,
              primaryMemberName: primaryMember.name,
            };
          }
        } else { 
          displayInfo = {
            name: member.name,
            status: member.status,
            planName: "Adherente (Sin plan familiar activo del titular)",
            message: `Hola, ${member.name.split(" ")[0]}. Tu titular (${primaryMember.name}) no tiene un Plan Familiar activo.`,
            messageType: "warning",
            isDependent: true,
            primaryMemberName: primaryMember.name,
          };
        }
      } else { 
        displayInfo = {
          name: member.name,
          status: member.status,
          planName: "Adherente (Error)",
          message: "Error al verificar tu estado como adherente. No se encontró el titular. Consulta en recepción.",
          messageType: "error",
          isDependent: true,
        };
      }
      if (displayInfo) onCheckinStatusChange(displayInfo.messageType);
    } else { // Individual member (not VIP, not dependent)
      const memberPayments = getPaymentsByMemberId(member.id)
        .filter(p => p.status === "Pagado")
        .sort((a, b) => new Date(b.coveredPeriodEnd).getTime() - new Date(a.coveredPeriodEnd).getTime());
      const latestValidPayment = memberPayments.length > 0 ? memberPayments[0] : null;
      const paidUntil = latestValidPayment ? formatDate(latestValidPayment.coveredPeriodEnd) : undefined;
      const paidUntilDate = latestValidPayment ? new Date(latestValidPayment.coveredPeriodEnd) : null;
      const today = new Date(); today.setHours(0, 0, 0, 0);

      let message: string;
      let messageType: "success" | "warning" | "error" = "success";

      if (member.status === "Activo") {
        if (paidUntilDate && paidUntilDate >= today) {
          message = `¡Bienvenido/a de nuevo, ${member.name.split(" ")[0]}! Tu acceso es válido.`;
          messageType = "success";
        } else if (paidUntilDate) {
          message = `¡Hola, ${member.name.split(" ")[0]}! Tu último pago cubrió hasta el ${paidUntil}. Por favor, regulariza tu situación.`;
          messageType = "warning";
        } else {
          message = `¡Hola, ${member.name.split(" ")[0]}! No encontramos un pago activo para tu plan "${memberPlanName}". Por favor, consulta en recepción.`;
          messageType = "warning";
        }
      } else if (member.status === "Suspendido") {
        message = `Acceso denegado. Tu cuenta está suspendida. Por favor, consulta en recepción.`;
        messageType = "error";
      } else { 
        message = `Tu cuenta está inactiva. Por favor, consulta en recepción para reactivarla.`;
        messageType = "error";
      }
      displayInfo = { name: member.name, status: member.status, planName: memberPlanName, paidUntil, message, messageType };
      onCheckinStatusChange(displayInfo.messageType);
    }

    if (displayInfo) {
      setMemberDisplayInfo(displayInfo);
      await logCheckinEventToFirestore({
        memberId: member.id,
        memberName: member.name,
        dniSearched: data.dni,
        statusShown: displayInfo.messageType, // Use the determined messageType for logging
        messageShown: displayInfo.message
      });
    }
    setIsSubmitting(false);
  };

  const getStatusColor = (status: MemberDisplayInfo["messageType"], isVip?: boolean) => {
    if (isVip) return 'text-yellow-900 dark:text-yellow-100';
    if (status === "success") return "text-green-700 dark:text-green-300"; // Adjusted for better contrast on colored bg
    if (status === "warning") return "text-orange-700 dark:text-orange-300"; // Adjusted
    if (status === "error") return "text-red-700 dark:text-red-300"; // Adjusted
    return "text-foreground";
  };

  const getStatusIconElement = (status: MemberDisplayInfo["messageType"], isVip?: boolean, isDependent?: boolean) => {
    if (isVip) return <Star className="h-12 w-12 mx-auto" />;
    if (isDependent && status === "success") return <Users2Icon className="h-12 w-12 mx-auto" />;
    if (status === "success") return <CheckCircle className="h-12 w-12 mx-auto" />;
    if (status === "warning") return <AlertTriangle className="h-12 w-12 mx-auto" />;
    if (status === "error") return <XCircle className="h-12 w-12 mx-auto" />;
    return null;
  };

  const handleDniChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;
    form.setValue('dni', value, { shouldValidate: true });
    if (value.length === 8 && !isSubmitting && !memberDisplayInfo && !error) {
      checkinFormSchema.shape.dni.safeParse(value).success && form.handleSubmit(onSubmit)();
    }
  };

  if (isLoadingMembers || isLoadingPlans || isLoadingPayments) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[calc(100vh-0px)] p-2 sm:p-4">
        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
        <p className="text-lg text-muted-foreground">Cargando datos del sistema...</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md">
      <Card className="shadow-2xl bg-background/80 backdrop-blur-sm">
        <CardContent className="p-6">
          {!memberDisplayInfo && !error && (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="dni"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input
                          type="password" 
                          inputMode="numeric" 
                          pattern="\d*"
                          placeholder="Ingresá tu DNI"
                          className="text-3xl p-6 text-center h-auto rounded-lg shadow-inner placeholder:text-3xl text-foreground focus:placeholder:text-transparent"
                          {...field}
                          onChange={handleDniChange}
                          maxLength={8}
                          autoFocus
                        />
                      </FormControl>
                      <FormMessage className="text-center text-base mt-1" />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full text-lg py-5 rounded-lg font-bold text-primary-foreground bg-primary hover:bg-primary/90"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <> <Loader2 className="mr-2 h-6 w-6 animate-spin" /> Verificando... </>
                  ) : ( "Acceder" )}
                </Button>
              </form>
            </Form>
          )}

          {error && !memberDisplayInfo && (
            <div className="text-center space-y-4 py-6">
              <XCircle className="h-16 w-16 mx-auto text-red-700 dark:text-red-300" />
              <p className="text-2xl font-semibold text-red-700 dark:text-red-300">Error en Check-in</p>
              <p className="text-base text-muted-foreground">{error}</p>
            </div>
          )}

          {memberDisplayInfo && (
            <div className={cn("text-center space-y-3 p-4 rounded-lg transition-colors duration-300",
              // Card background is driven by page background, so this inner card background can be more subtle or removed
              // memberDisplayInfo.messageType === 'success' && !memberDisplayInfo.isVip ? 'bg-green-500/10' :
              // memberDisplayInfo.messageType === 'warning' ? 'bg-yellow-500/10' :
              // memberDisplayInfo.messageType === 'error' ? 'bg-red-500/10' :
              // memberDisplayInfo.isVip ? 'bg-transparent' : '' 
            )}>
              <div className={cn("mb-4", getStatusColor(memberDisplayInfo.messageType, memberDisplayInfo.isVip))}>
                {getStatusIconElement(memberDisplayInfo.messageType, memberDisplayInfo.isVip, memberDisplayInfo.isDependent)}
              </div>
              <p className={cn("text-xl font-bold", getStatusColor(memberDisplayInfo.messageType, memberDisplayInfo.isVip))}>{memberDisplayInfo.message}</p>
              <Card className={cn("text-left mt-4 shadow-md",
                memberDisplayInfo.isVip ? 'bg-yellow-100/80 dark:bg-yellow-700/50 border-yellow-500' : 
                memberDisplayInfo.messageType === 'success' ? 'bg-green-100/70 dark:bg-green-700/40 border-green-500' :
                memberDisplayInfo.messageType === 'warning' ? 'bg-orange-100/70 dark:bg-orange-700/40 border-orange-500' :
                memberDisplayInfo.messageType === 'error' ? 'bg-red-100/70 dark:bg-red-700/40 border-red-500' :
                'bg-background/70'
              )}>
                <CardHeader className="pb-3 pt-4 px-4">
                  <CardTitle className={cn("text-lg flex items-center",
                    memberDisplayInfo.isVip ? 'text-yellow-800 dark:text-amber-200' :
                    memberDisplayInfo.messageType === 'success' ? 'text-green-800 dark:text-green-200' :
                    memberDisplayInfo.messageType === 'warning' ? 'text-orange-800 dark:text-orange-200' :
                    memberDisplayInfo.messageType === 'error' ? 'text-red-800 dark:text-red-200' :
                    'text-primary'
                  )}>
                     <User className="mr-2 h-5 w-5" /> {memberDisplayInfo.name}
                  </CardTitle>
                </CardHeader>
                <CardContent className={cn("space-y-1.5 text-sm px-4 pb-4",
                   memberDisplayInfo.isVip ? 'text-yellow-900 dark:text-amber-100' :
                   memberDisplayInfo.messageType === 'success' ? 'text-green-900 dark:text-green-100' :
                   memberDisplayInfo.messageType === 'warning' ? 'text-orange-900 dark:text-orange-100' :
                   memberDisplayInfo.messageType === 'error' ? 'text-red-900 dark:text-red-100' :
                   ''
                )}>
                  <div className="flex items-center">
                    <FileText className="mr-2 h-4 w-4 text-muted-foreground" />
                    <strong>Plan:</strong> <span className="ml-1.5">{memberDisplayInfo.planName || "N/A"}</span>
                  </div>
                  <div className="flex items-center">
                    <span className={cn("mr-2 p-1 rounded-full h-2.5 w-2.5 inline-block",
                      memberDisplayInfo.status === 'Activo' && (
                        memberDisplayInfo.isVip ? 'bg-yellow-500' : 
                        memberDisplayInfo.messageType === 'success' ? 'bg-green-500' : 
                        memberDisplayInfo.messageType === 'warning' ? 'bg-orange-500' : 
                        memberDisplayInfo.messageType === 'error' ? 'bg-red-500' : 'bg-gray-500'
                      ),
                      memberDisplayInfo.status === 'Inactivo' && 'bg-gray-500',
                      memberDisplayInfo.status === 'Suspendido' && 'bg-red-500',
                    )}></span>
                    <strong>Estado:</strong> <span className="ml-1.5">{memberDisplayInfo.status}</span>
                  </div>
                  {!memberDisplayInfo.isVip && !memberDisplayInfo.isDependent && memberDisplayInfo.paidUntil && (
                    <div className="flex items-center">
                        <CalendarClock className="mr-2 h-4 w-4 text-muted-foreground" />
                        <strong>Pagado hasta:</strong> <span className="ml-1.5">{memberDisplayInfo.paidUntil}</span>
                    </div>
                  )}
                   {memberDisplayInfo.isDependent && memberDisplayInfo.primaryMemberName && (
                    <div className="flex items-center text-xs text-muted-foreground pt-1">
                        <Users2Icon className="mr-1.5 h-3.5 w-3.5" />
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
