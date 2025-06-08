
"use client";

import { useState } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Loader2, Search, CheckCircle, XCircle, AlertTriangle, CalendarClock, User, Award, FileText, RefreshCw } from "lucide-react";
import { MOCK_ADMIN_MEMBERS, MOCK_SUBSCRIPTION_PLANS, MOCK_PAYMENT_RECORDS, formatDate } from "@/lib/constants";
import type { AdminMember, SubscriptionPlan, PaymentRecord } from "@/types";
import { cn } from "@/lib/utils";

const checkinFormSchema = z.object({
  dni: z.string().min(1, "El DNI es requerido.").regex(/^\d+$/, "El DNI solo debe contener números."),
});

type CheckinFormValues = z.infer<typeof checkinFormSchema>;

interface MemberDisplayInfo {
  name: string;
  status: AdminMember["status"];
  planName?: string;
  paidUntil?: string;
  hierarchyName?: string;
  message: string;
  messageType: "success" | "warning" | "error";
}

export function CheckinClient() {
  const [isLoading, setIsLoading] = useState(false);
  const [memberDisplayInfo, setMemberDisplayInfo] = useState<MemberDisplayInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<CheckinFormValues>({
    resolver: zodResolver(checkinFormSchema),
    defaultValues: { dni: "" },
  });

  const onSubmit: SubmitHandler<CheckinFormValues> = async (data) => {
    setIsLoading(true);
    setMemberDisplayInfo(null);
    setError(null);
    await new Promise(resolve => setTimeout(resolve, 700)); // Simulate API call

    const member = MOCK_ADMIN_MEMBERS.find(m => m.dni === data.dni);

    if (!member) {
      setError("DNI no encontrado. Por favor, verifica el número o consulta en recepción.");
      setIsLoading(false);
      return;
    }

    let planName: string | undefined = "Sin Plan";
    if (member.subscriptionPlanId) {
      const plan = MOCK_SUBSCRIPTION_PLANS.find(p => p.id === member.subscriptionPlanId);
      planName = plan ? plan.name : "Plan Desconocido";
    }
    
    const memberPayments = MOCK_PAYMENT_RECORDS
      .filter(p => p.memberId === member.id && p.status === "Pagado")
      .sort((a, b) => new Date(b.coveredPeriodEnd).getTime() - new Date(a.coveredPeriodEnd).getTime());
    
    const latestValidPayment = memberPayments.length > 0 ? memberPayments[0] : null;
    const paidUntil = latestValidPayment ? formatDate(latestValidPayment.coveredPeriodEnd) : undefined;
    const paidUntilDate = latestValidPayment ? new Date(latestValidPayment.coveredPeriodEnd) : null;
    const today = new Date();
    today.setHours(0,0,0,0);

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

    setMemberDisplayInfo({
      name: member.name,
      status: member.status,
      planName,
      paidUntil,
      // hierarchyName: member.hierarchyId ? MOCK_HIERARCHY_LEVELS.find(h => h.id === member.hierarchyId)?.name : "No asignada", // Assuming MOCK_HIERARCHY_LEVELS is available
      message,
      messageType,
    });

    setIsLoading(false);
  };

  const handleClear = () => {
    form.reset({ dni: "" });
    setMemberDisplayInfo(null);
    setError(null);
    setIsLoading(false);
  };
  
  const getStatusColor = (status: MemberDisplayInfo["messageType"]) => {
    if (status === "success") return "text-green-500";
    if (status === "warning") return "text-yellow-500";
    if (status === "error") return "text-red-500";
    return "text-foreground";
  };

  const getStatusIcon = (status: MemberDisplayInfo["messageType"]) => {
    if (status === "success") return <CheckCircle className="h-16 w-16 mx-auto" />;
    if (status === "warning") return <AlertTriangle className="h-16 w-16 mx-auto" />;
    if (status === "error") return <XCircle className="h-16 w-16 mx-auto" />;
    return null;
  };


  return (
    <div className="w-full max-w-2xl">
      <Card className="shadow-2xl">
        <CardContent className="p-8">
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
                          type="text"
                          placeholder="Ingresa tu número de DNI"
                          className="text-3xl p-8 text-center h-auto rounded-lg shadow-inner placeholder:text-4xl"
                          {...field}
                          autoFocus
                        />
                      </FormControl>
                      <FormMessage className="text-center text-lg mt-2" />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full text-2xl py-8 rounded-lg" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-3 h-8 w-8 animate-spin" /> Verificando...
                    </>
                  ) : (
                    <>
                      <Search className="mr-3 h-8 w-8" /> Acceder / Consultar
                    </>
                  )}
                </Button>
              </form>
            </Form>
          )}

          {error && !memberDisplayInfo && (
            <div className="text-center space-y-6 py-8">
              <XCircle className="h-20 w-20 mx-auto text-red-500" />
              <p className="text-3xl font-semibold text-red-500">Error en Check-in</p>
              <p className="text-xl text-muted-foreground">{error}</p>
              <Button onClick={handleClear} className="text-xl py-6 px-8 mt-6" variant="outline">
                <RefreshCw className="mr-2 h-6 w-6" /> Intentar de Nuevo
              </Button>
            </div>
          )}

          {memberDisplayInfo && (
            <div className={cn("text-center space-y-4 p-6 rounded-lg", 
              memberDisplayInfo.messageType === 'success' && 'bg-green-500/10',
              memberDisplayInfo.messageType === 'warning' && 'bg-yellow-500/10',
              memberDisplayInfo.messageType === 'error' && 'bg-red-500/10',
            )}>
              <div className={cn("mb-6", getStatusColor(memberDisplayInfo.messageType))}>
                {getStatusIcon(memberDisplayInfo.messageType)}
              </div>
              
              <p className={cn("text-4xl font-bold", getStatusColor(memberDisplayInfo.messageType))}>
                {memberDisplayInfo.message}
              </p>

              <Card className="text-left mt-6 bg-background/70 shadow-md">
                <CardHeader>
                    <CardTitle className="text-3xl flex items-center text-primary">
                        <User className="mr-3 h-8 w-8" /> {memberDisplayInfo.name}
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xl">
                  <div className="flex items-center">
                    <FileText className="mr-3 h-6 w-6 text-muted-foreground" />
                    <strong>Plan:</strong> <span className="ml-2">{memberDisplayInfo.planName || "N/A"}</span>
                  </div>
                  {/* <div className="flex items-center">
                    <Award className="mr-3 h-6 w-6 text-muted-foreground" />
                    <strong>Jerarquía:</strong> <span className="ml-2">{memberDisplayInfo.hierarchyName || "N/A"}</span>
                  </div> */}
                  <div className="flex items-center">
                    <span className={cn("mr-3 p-1.5 rounded-full", 
                      memberDisplayInfo.status === 'Activo' && 'bg-green-500',
                      memberDisplayInfo.status === 'Inactivo' && 'bg-gray-500',
                      memberDisplayInfo.status === 'Suspendido' && 'bg-red-500',
                    )}></span>
                    <strong>Estado:</strong> <span className="ml-2">{memberDisplayInfo.status}</span>
                  </div>
                  {memberDisplayInfo.paidUntil && (
                    <div className="flex items-center">
                      <CalendarClock className="mr-3 h-6 w-6 text-muted-foreground" />
                      <strong>Pagado hasta:</strong> <span className="ml-2">{memberDisplayInfo.paidUntil}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
              
              <Button onClick={handleClear} className="text-xl py-6 px-10 mt-8 w-full sm:w-auto" variant="outline">
                <RefreshCw className="mr-2 h-6 w-6" /> Nuevo Check-in
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

