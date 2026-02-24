"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Confetti from 'react-confetti';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Loader2, CheckCircle, XCircle, AlertTriangle, CalendarClock, User, FileText, Star, Users2Icon, PartyPopper, Award, Briefcase, LogOut, LogIn } from "lucide-react";
import type { MemberDisplayInfo, AdminMember, SubscriptionPlan, PaymentRecord, CheckinLogEntry, AdminNotificationEntry } from "@/types";
import { cn } from "@/lib/utils";
import { db } from "@/lib/firebaseConfig";
import { collection, query, where, getDocs, limit, doc, getDoc, addDoc } from "firebase/firestore";
import { v4 as uuidv4 } from "uuid";
import { getDay, parseISO, differenceInDays } from "date-fns";
import { formatDate, VIP_PLAN_ID, BONIFICADO_PLAN_ID, BONIFICADO_PLAN_NAME } from "@/lib/constants";
import { useToast } from "@/hooks/use-toast";

const checkinFormSchema = z.object({
  dni: z.string()
    .min(1, "El DNI es requerido.")
    .regex(/^\d+$/, "El DNI solo debe contener números.")
    .length(8, "El DNI debe tener exactamente 8 dígitos."),
});

type CheckinFormValues = z.infer<typeof checkinFormSchema>;

interface CheckinClientProps {
  onVipCheckinStatusChange: (isVipActive: boolean) => void;
  onCheckinStatusChange: (status: MemberDisplayInfo['messageType'] | 'info' | 'idle') => void;
  onBirthdayCheckinStatusChange: (isBirthday: boolean) => void;
}

export function CheckinClient({ onVipCheckinStatusChange, onCheckinStatusChange, onBirthdayCheckinStatusChange }: CheckinClientProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [memberDisplayInfo, setMemberDisplayInfo] = useState<MemberDisplayInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isStaffMode, setIsStaffMode] = useState(false);
  const resetTimerRef = useRef<NodeJS.Timeout | null>(null);
  const dniInputRef = useRef<HTMLInputElement>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const { toast } = useToast();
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
    setIsStaffMode(false);
    onVipCheckinStatusChange(false);
    onBirthdayCheckinStatusChange(false);
    onCheckinStatusChange('idle');
    focusDniInput();
  }, [form, onVipCheckinStatusChange, onBirthdayCheckinStatusChange, onCheckinStatusChange, focusDniInput]);

  useEffect(() => {
    if ((memberDisplayInfo || error) && !isStaffMode) {
      clearResetTimer();
      const duration = (memberDisplayInfo?.isBirthday || showConfetti) ? 7000 : 4000;
      resetTimerRef.current = setTimeout(() => {
        handleClear();
      }, duration);
    }
    return () => {
      clearResetTimer();
    };
  }, [memberDisplayInfo, error, handleClear, showConfetti, isStaffMode]);

  // Logging helpers (Client-side)
  const logCheckinEvent = async (logEntryData: Omit<CheckinLogEntry, 'logId' | 'timestamp'>) => {
    try {
      await addDoc(collection(db!, 'checkinLogs'), {
        ...logEntryData,
        logId: uuidv4(),
        timestamp: new Date().toISOString()
      });
    } catch (e) {
      console.error("Error logging checkin:", e);
    }
  };

  const logAdminNotification = async (notificationData: Omit<AdminNotificationEntry, 'id' | 'timestamp' | 'notifiedAdmin'>) => {
    try {
      await addDoc(collection(db!, 'adminNotifications'), {
        ...notificationData,
        timestamp: new Date().toISOString(),
        notifiedAdmin: false
      });
    } catch (e) {
      console.error("Error logging admin notification:", e);
    }
  };

  const onSubmit: SubmitHandler<CheckinFormValues> = async (data) => {
    setIsSubmitting(true);
    setMemberDisplayInfo(null);
    setError(null);
    clearResetTimer();
    onVipCheckinStatusChange(false);
    onBirthdayCheckinStatusChange(false);
    onCheckinStatusChange('idle');

    if (!db) {
      setError("Error de conexión con la base de datos.");
      setIsSubmitting(false);
      return;
    }

    try {
      // 1. Find member by DNI
      const membersRef = collection(db, 'members');
      const q = query(membersRef, where("dni", "==", data.dni), limit(1));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        const errMsg = "DNI no encontrado. Por favor, verifica el número o consulta en recepción.";
        setError(errMsg);
        onCheckinStatusChange('info');
        await logCheckinEvent({ dniSearched: data.dni, statusShown: 'info', messageShown: errMsg });
        await logAdminNotification({ dniSearched: data.dni, checkinMessage: errMsg, checkinStatus: 'info' });
        setIsSubmitting(false);
        return;
      }
      
      const memberDoc = querySnapshot.docs[0];
      const member = { id: memberDoc.id, ...memberDoc.data() } as AdminMember;
      const firstName = member.name.trim().split(" ")[0];

      // Logic for STAFF
      if (member.isStaff) {
        setMemberDisplayInfo({
          name: member.name,
          status: member.status,
          message: `Hola ${firstName}, ¿vienes a trabajar o a entrenar?`,
          messageType: 'info',
          isStaff: true,
          memberId: member.id
        });
        setIsStaffMode(true);
        onCheckinStatusChange('info');
        setIsSubmitting(false);
        return;
      }

      // Check birthday
      const isBirthday = (() => {
        if (!member.birthDate) return false;
        const today = new Date();
        const bd = new Date(`${member.birthDate}T00:00:00`);
        return today.getMonth() === bd.getMonth() && today.getDate() === bd.getDate();
      })();

      // 2. Check Status
      if (member.status === 'Suspendido' || member.status === 'Inactivo') {
        const msg = `Acceso denegado. Tu cuenta está ${member.status.toLowerCase()}.`;
        const result: MemberDisplayInfo = { name: member.name, status: member.status, message: msg, messageType: "error", isBirthday };
        setMemberDisplayInfo(result);
        onCheckinStatusChange('error');
        await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: data.dni, statusShown: 'error', messageShown: msg });
        setIsSubmitting(false);
        return;
      }

      // 3. Bonificado Logic
      if (member.subscriptionPlanId === BONIFICADO_PLAN_ID) {
        const todayDay = getDay(new Date());
        if (![1, 3, 5].includes(todayDay)) {
          const msg = "Plan Bonificado: Acceso permitido solo Lunes, Miércoles y Viernes.";
          const result: MemberDisplayInfo = { name: member.name, status: member.status, planName: BONIFICADO_PLAN_NAME, message: msg, messageType: "warning", isBonificado: true, isBirthday };
          setMemberDisplayInfo(result);
          onCheckinStatusChange('warning');
          await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: data.dni, statusShown: 'warning', messageShown: msg });
          setIsSubmitting(false);
          return;
        }
      }

      // 4. General Access Validation
      const planDoc = member.subscriptionPlanId ? await getDoc(doc(db, 'subscriptionPlans', member.subscriptionPlanId)) : null;
      const plan = planDoc?.exists() ? planDoc.data() as SubscriptionPlan : null;
      const planName = plan?.name || 'Sin Plan';

      // Payments
      const payQ = query(collection(db, 'payments'), where("memberId", "==", member.id), where("status", "==", "Pagado"), limit(10));
      const paySnap = await getDocs(payQ);
      const payments = paySnap.docs.map(d => d.data() as PaymentRecord).sort((a,b) => b.coveredPeriodEnd.localeCompare(a.coveredPeriodEnd));
      const latestPayment = payments[0] || null;
      const paidUntilDate = latestPayment ? new Date(`${latestPayment.coveredPeriodEnd}T00:00:00`) : null;
      const today = new Date(); today.setHours(0,0,0,0);

      if (member.status === 'Activo' && ((paidUntilDate && paidUntilDate >= today) || member.subscriptionPlanId === VIP_PLAN_ID)) {
        const msg = isBirthday ? `¡Feliz cumpleaños, ${firstName}! Disfruta tu día.` : `¡Bienvenido/a, ${firstName}!`;
        const result: MemberDisplayInfo = { 
          name: member.name, 
          status: member.status, 
          planName, 
          message: msg, 
          messageType: "success", 
          isBirthday, 
          isVip: member.subscriptionPlanId === VIP_PLAN_ID,
          paidUntil: latestPayment ? formatDate(latestPayment.coveredPeriodEnd) : undefined
        };
        setMemberDisplayInfo(result);
        onCheckinStatusChange('success');
        if (isBirthday) setShowConfetti(true);
        await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: data.dni, statusShown: 'success', messageShown: msg });
      } else {
        const msg = "Pago vencido o sin registro. Por favor, regulariza tu situación en recepción.";
        const result: MemberDisplayInfo = { name: member.name, status: member.status, planName, message: msg, messageType: "warning", isBirthday };
        setMemberDisplayInfo(result);
        onCheckinStatusChange('warning');
        await logCheckinEvent({ memberId: member.id, memberName: member.name, dniSearched: data.dni, statusShown: 'warning', messageShown: msg });
      }

    } catch (e: any) {
      setError("Error al procesar el check-in. Intenta de nuevo.");
      console.error("Checkin processing error:", e);
    } finally {
      setIsSubmitting(false);
      form.reset({ dni: "" });
    }
  };

  const handleStaffClocking = async (type: 'entrada' | 'salida') => {
    if (!memberDisplayInfo?.memberId || !db) return;
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'staffAttendance'), {
        staffId: memberDisplayInfo.memberId,
        staffName: memberDisplayInfo.name,
        dni: form.getValues('dni') || 'N/A',
        timestamp: new Date().toISOString(),
        type: type
      });
      toast({ title: "Registro Exitoso", description: `Has marcado tu ${type === 'entrada' ? 'ingreso' : 'egreso'} laboral.` });
      handleClear();
    } catch (e) {
      setError("Error de permisos al registrar asistencia laboral.");
      setMemberDisplayInfo(null);
      setIsStaffMode(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStaffMemberAccess = () => {
    if (!memberDisplayInfo?.memberId) return;
    // Just re-run the process without staff mode
    setIsStaffMode(false);
    // Triggering access as member by finding member again but skipping staff prompt
    // For simplicity, we just clear and ask to enter DNI again or reuse the data
    handleClear(); 
    toast({ description: "Por favor, ingresa tu DNI nuevamente para acceder como miembro." });
  };

  const getStatusColor = (status: MemberDisplayInfo["messageType"], isVip?: boolean, isBirthday?: boolean, isBonificado?: boolean) => {
    if (isBirthday) return 'text-yellow-500 dark:text-yellow-300';
    if (isVip) return 'text-yellow-800 dark:text-yellow-100';
    if (isBonificado) return 'text-purple-700 dark:text-purple-300';
    if (status === "success") return "text-green-700 dark:text-green-300";
    if (status === "warning") return "text-orange-700 dark:text-orange-300";
    if (status === "error") return "text-red-700 dark:text-red-300";
    if (status === "info") return "text-blue-700 dark:text-blue-300";
    return "text-foreground";
  };

  const getStatusIconElement = (status: MemberDisplayInfo["messageType"], isVip?: boolean, isDependent?: boolean, isBirthday?: boolean, isBonificado?: boolean, isStaff?: boolean) => {
    const iconSize = "h-20 w-20";
    if (isStaff) return <Briefcase className={cn(iconSize, "mx-auto")} />;
    if (isBirthday) return <PartyPopper className={cn(iconSize, "mx-auto")} />;
    if (isVip) return <Star className={cn(iconSize, "mx-auto")} />;
    if (isBonificado && status === 'success') return <Award className={cn(iconSize, "mx-auto")} />;
    if (isDependent && status === "success") return <Users2Icon className={cn(iconSize, "mx-auto")} />;
    if (status === "success") return <CheckCircle className={cn(iconSize, "mx-auto")} />;
    if (status === "warning") return <AlertTriangle className={cn(iconSize, "mx-auto")} />;
    if (status === "error") return <XCircle className={cn(iconSize, "mx-auto")} />;
    if (status === "info") return <Briefcase className={cn(iconSize, "mx-auto")} />;
    return null;
  };

  const handleDniChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;
    const numericValue = value.replace(/\D/g, '');
    form.setValue('dni', numericValue, { shouldValidate: true });
    if (numericValue.length === 8 && !isSubmitting && !memberDisplayInfo && !error) {
      form.handleSubmit(onSubmit)();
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
                          disabled={isSubmitting}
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
              <p className="text-4xl font-semibold text-red-700 dark:text-red-300">Aviso</p>
              <p className="text-lg text-muted-foreground">{error}</p>
              <Button onClick={handleClear} variant="outline" className="mt-4" size="lg">Volver a intentar</Button>
            </div>
          )}

          {memberDisplayInfo && (
            <div className={cn("text-center space-y-4 p-4 rounded-lg transition-colors duration-300")}>
              <div className={cn("mb-5", getStatusColor(memberDisplayInfo.messageType, memberDisplayInfo.isVip, memberDisplayInfo.isBirthday, memberDisplayInfo.isBonificado))}>
                {getStatusIconElement(memberDisplayInfo.messageType, memberDisplayInfo.isVip, memberDisplayInfo.isDependent, memberDisplayInfo.isBirthday, memberDisplayInfo.isBonificado, memberDisplayInfo.isStaff)}
              </div>
              <p className={cn("text-3xl font-bold", getStatusColor(memberDisplayInfo.messageType, memberDisplayInfo.isVip, memberDisplayInfo.isBirthday, memberDisplayInfo.isBonificado))}>{memberDisplayInfo.message}</p>
              
              {isStaffMode ? (
                <div className="grid grid-cols-1 gap-4 mt-8">
                  <div className="grid grid-cols-2 gap-4">
                    <Button 
                      variant="outline" 
                      size="lg" 
                      className="h-24 text-lg border-primary/50 hover:bg-primary/10 flex-col gap-1"
                      onClick={() => handleStaffClocking('entrada')}
                      disabled={isSubmitting}
                    >
                      <LogIn className="h-8 w-8 text-green-600" />
                      Iniciar Turno
                    </Button>
                    <Button 
                      variant="outline" 
                      size="lg" 
                      className="h-24 text-lg border-primary/50 hover:bg-primary/10 flex-col gap-1"
                      onClick={() => handleStaffClocking('salida')}
                      disabled={isSubmitting}
                    >
                      <LogOut className="h-8 w-8 text-red-600" />
                      Finalizar Turno
                    </Button>
                  </div>
                  <Button 
                    variant="secondary" 
                    size="lg" 
                    className="h-16 text-lg w-full"
                    onClick={handleStaffMemberAccess}
                    disabled={isSubmitting}
                  >
                    <User className="mr-2 h-6 w-6" />
                    Solo Acceso al Gimnasio
                  </Button>
                  <Button variant="ghost" onClick={handleClear} className="mt-4" disabled={isSubmitting}>Cancelar</Button>
                </div>
              ) : (
                <Card className={cn("text-left mt-6 shadow-md",
                  memberDisplayInfo.isBirthday ? 'bg-yellow-100/70 dark:bg-yellow-800/30 border-yellow-500' :
                  memberDisplayInfo.isBonificado ? 'bg-purple-100/70 dark:bg-purple-800/30 border-purple-500' :
                  memberDisplayInfo.isVip ? 'bg-gray-200/80 dark:bg-gray-800/50 border-yellow-500' :
                  memberDisplayInfo.messageType === 'success' ? 'bg-green-100/70 dark:bg-green-700/40 border-green-500' :
                  memberDisplayInfo.messageType === 'warning' ? 'bg-orange-100/70 dark:bg-orange-700/40 border-orange-500' :
                  memberDisplayInfo.messageType === 'error' ? 'bg-red-100/70 dark:bg-red-700/40 border-red-500' :
                  'bg-background/70'
                )}>
                  <CardHeader className="pb-3 pt-4 px-5">
                    <CardTitle className={cn("text-2xl flex items-center",
                      memberDisplayInfo.isBirthday ? 'text-yellow-700 dark:text-yellow-200' :
                      memberDisplayInfo.isBonificado ? 'text-purple-700 dark:text-purple-200' :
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
                     memberDisplayInfo.isBonificado ? 'text-purple-800 dark:text-purple-100' :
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
                    {!memberDisplayInfo.isVip && !memberDisplayInfo.isBonificado && !memberDisplayInfo.isDependent && memberDisplayInfo.paidUntil && (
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
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}