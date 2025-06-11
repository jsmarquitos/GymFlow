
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
import { Loader2, CheckCircle, XCircle, AlertTriangle, CalendarClock, User, FileText, RefreshCw, Star } from "lucide-react";
import { formatDate, VIP_PLAN_ID, VIP_PLAN_NAME } from "@/lib/constants";
import type { AdminMember, CheckinLogEntry, SubscriptionPlan, PaymentRecord, MemberDisplayInfo } from "@/types";
import { cn } from "@/lib/utils";
import { useMembers } from "@/hooks/useMembers";
import { useSubscriptionPlans } from "@/hooks/useSubscriptionPlans";
import { usePayments } from "@/hooks/usePayments";

const checkinFormSchema = z.object({
  dni: z.string().min(1, "El DNI es requerido.").regex(/^\d+$/, "El DNI solo debe contener números."),
});

type CheckinFormValues = z.infer<typeof checkinFormSchema>;

const CHECKIN_LOGS_STORAGE_KEY = 'GYMFLOW_CHECKIN_LOGS';

const logCheckinEvent = (logEntryData: Omit<CheckinLogEntry, 'logId' | 'timestamp'>) => {
  if (typeof window === 'undefined') return;
  const newLogEntry: CheckinLogEntry = { ...logEntryData, logId: uuidv4(), timestamp: new Date().toISOString() };
  try {
    const storedLogs = localStorage.getItem(CHECKIN_LOGS_STORAGE_KEY);
    const logs: CheckinLogEntry[] = storedLogs ? JSON.parse(storedLogs) : [];
    logs.unshift(newLogEntry);
    localStorage.setItem(CHECKIN_LOGS_STORAGE_KEY, JSON.stringify(logs.slice(0, 100)));
  } catch (error) {
    console.error("Error guardando registro de check-in en localStorage", error);
  }
};

interface CheckinClientProps {
  onVipCheckinStatusChange: (isVipActive: boolean) => void;
}

export function CheckinClient({ onVipCheckinStatusChange }: CheckinClientProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [memberDisplayInfo, setMemberDisplayInfo] = useState<MemberDisplayInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resetTimerRef = useRef<NodeJS.Timeout | null>(null);

  const { getMemberByDni, isLoading: isLoadingMembers } = useMembers();
  const { plans, isLoading: isLoadingPlans } = useSubscriptionPlans();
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
  }, [form, onVipCheckinStatusChange]);

  useEffect(() => {
    if (memberDisplayInfo || error) {
      clearResetTimer();
      resetTimerRef.current = setTimeout(() => {
        handleClear();
      }, 7000);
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
    // REMOVED: onVipCheckinStatusChange(false); // This was resetting the VIP flow prematurely

    await new Promise(resolve => setTimeout(resolve, 700));

    const member = getMemberByDni(data.dni);

    if (!member) {
      const errorMessage = "DNI no encontrado. Por favor, verifica el número o consulta en recepción.";
      setError(errorMessage);
      setIsSubmitting(false);
      onVipCheckinStatusChange(false); // Ensure VIP flow is off if no member found
      logCheckinEvent({ dniSearched: data.dni, statusShown: 'info', messageShown: errorMessage });
      return;
    }

    let planName: string | undefined = "Sin Plan";
    let isVipMember = false;
    if (member.subscriptionPlanId) {
      const plan = plans.find(p => p.id === member.subscriptionPlanId);
      if (plan) {
        planName = plan.name;
        // Robust V.I.P. check: prioritize ID, then fallback to trimmed name comparison.
        const isVipById = plan.id === VIP_PLAN_ID;
        const isVipByName = plan.name && VIP_PLAN_NAME && plan.name.trim() === VIP_PLAN_NAME.trim();
        if (isVipById || isVipByName) {
          isVipMember = true;
        }
      } else {
        planName = "Plan Desconocido";
      }
    }

    let message: string;
    let messageType: "success" | "warning" | "error" = "success";
    let paidUntil: string | undefined = undefined;

    if (isVipMember) {
      message = `¡Acceso V.I.P. Concedido, ${member.name.split(" ")[0]}! Disfruta de tus beneficios exclusivos.`;
      messageType = "success";
      onVipCheckinStatusChange(true);
    } else {
      onVipCheckinStatusChange(false); // Ensure VIP flow is off for non-VIPs
      const memberPayments = getPaymentsByMemberId(member.id)
        .filter(p => p.status === "Pagado")
        .sort((a, b) => new Date(b.coveredPeriodEnd).getTime() - new Date(a.coveredPeriodEnd).getTime());

      const latestValidPayment = memberPayments.length > 0 ? memberPayments[0] : null;
      paidUntil = latestValidPayment ? formatDate(latestValidPayment.coveredPeriodEnd) : undefined;
      const paidUntilDate = latestValidPayment ? new Date(latestValidPayment.coveredPeriodEnd) : null;
      const today = new Date();
      today.setHours(0,0,0,0);

      if (member.status === "Activo") {
        if (paidUntilDate && paidUntilDate >= today) {
          message = `¡Bienvenido/a de nuevo, ${member.name.split(" ")[0]}! Tu acceso es válido.`;
          messageType = "success";
        } else if (paidUntilDate) {
          message = `¡Hola, ${member.name.split(" ")[0]}! Tu último pago cubrió hasta el ${paidUntil}. Por favor, regulariza tu situación.`;
          messageType = "warning";
        } else {
          message = `¡Hola, ${member.name.split(" ")[0]}! No encontramos un pago activo. Por favor, consulta en recepción.`;
          messageType = "warning";
        }
      } else if (member.status === "Suspendido") {
        message = `Acceso denegado. Tu cuenta está suspendida. Por favor, consulta en recepción.`;
        messageType = "error";
      } else { // Inactivo
        message = `Tu cuenta está inactiva. Por favor, consulta en recepción para reactivarla.`;
        messageType = "error";
      }
    }

    const displayInfo: MemberDisplayInfo = {
      name: member.name,
      status: member.status,
      planName,
      paidUntil,
      message,
      messageType,
      isVip: isVipMember
    };
    setMemberDisplayInfo(displayInfo);
    logCheckinEvent({
      memberId: member.id,
      memberName: member.name,
      dniSearched: data.dni,
      statusShown: displayInfo.messageType,
      messageShown: displayInfo.message
    });
    setIsSubmitting(false);
  };

  const getStatusColor = (status: MemberDisplayInfo["messageType"], isVip?: boolean) => {
    if (isVip) return 'text-yellow-900 dark:text-yellow-100';
    if (status === "success") return "text-green-500";
    if (status === "warning") return "text-yellow-500";
    if (status === "error") return "text-red-500";
    return "text-foreground";
  };

  const getStatusIconElement = (status: MemberDisplayInfo["messageType"], isVip?: boolean) => {
    if (isVip) return <Star className="h-12 w-12 mx-auto" />;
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
      <Card className="shadow-2xl">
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
              <XCircle className="h-16 w-16 mx-auto text-red-500" />
              <p className="text-2xl font-semibold text-red-500">Error en Check-in</p>
              <p className="text-base text-muted-foreground">{error}</p>
              <Button onClick={handleClear} className="text-base py-3 px-5 mt-4" variant="outline">
                <RefreshCw className="mr-2 h-5 w-5" /> Intentar de Nuevo
              </Button>
            </div>
          )}

          {memberDisplayInfo && (
            <div className={cn("text-center space-y-3 p-4 rounded-lg transition-colors duration-300",
              memberDisplayInfo.messageType === 'success' && !memberDisplayInfo.isVip ? 'bg-green-500/10' :
              memberDisplayInfo.messageType === 'warning' ? 'bg-yellow-500/10' :
              memberDisplayInfo.messageType === 'error' ? 'bg-red-500/10' :
              memberDisplayInfo.isVip ? 'bg-transparent' : ''
            )}>
              <div className={cn("mb-4", getStatusColor(memberDisplayInfo.messageType, memberDisplayInfo.isVip))}>
                {getStatusIconElement(memberDisplayInfo.messageType, memberDisplayInfo.isVip)}
              </div>
              <p className={cn("text-xl font-bold", getStatusColor(memberDisplayInfo.messageType, memberDisplayInfo.isVip))}>{memberDisplayInfo.message}</p>
              <Card className={cn("text-left mt-4 shadow-md",
                memberDisplayInfo.isVip ? 'bg-yellow-50/80 dark:bg-yellow-800/50 border-yellow-400' : 'bg-background/70'
              )}>
                <CardHeader className="pb-3 pt-4 px-4">
                  <CardTitle className={cn("text-lg flex items-center",
                    memberDisplayInfo.isVip ? 'text-yellow-700 dark:text-amber-300' : 'text-primary'
                  )}>
                     <User className="mr-2 h-5 w-5" /> {memberDisplayInfo.name}
                  </CardTitle>
                </CardHeader>
                <CardContent className={cn("space-y-1.5 text-sm px-4 pb-4",
                  memberDisplayInfo.isVip ? 'text-yellow-800 dark:text-amber-200' : ''
                )}>
                  <div className="flex items-center"><FileText className="mr-2 h-4 w-4 text-muted-foreground" /><strong>Plan:</strong> <span className="ml-1.5">{memberDisplayInfo.planName || "N/A"}</span></div>
                  <div className="flex items-center">
                    <span className={cn("mr-2 p-1 rounded-full h-2.5 w-2.5 inline-block",
                      memberDisplayInfo.status === 'Activo' && (memberDisplayInfo.isVip ? 'bg-yellow-500' : 'bg-green-500'),
                      memberDisplayInfo.status === 'Inactivo' && 'bg-gray-500',
                      memberDisplayInfo.status === 'Suspendido' && 'bg-red-500',
                    )}></span>
                    <strong>Estado:</strong> <span className="ml-1.5">{memberDisplayInfo.status}</span>
                  </div>
                  {!memberDisplayInfo.isVip && memberDisplayInfo.paidUntil && (
                    <div className="flex items-center">
                        <CalendarClock className="mr-2 h-4 w-4 text-muted-foreground" />
                        <strong>Pagado hasta:</strong> <span className="ml-1.5">{memberDisplayInfo.paidUntil}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
              <Button onClick={handleClear} className="text-base py-3 px-6 mt-4 w-full sm:w-auto" variant="outline">
                <RefreshCw className="mr-2 h-5 w-5" /> Nuevo Check-in
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
