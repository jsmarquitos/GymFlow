
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { PaymentRecord, AdminMember } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarIcon, Search, CreditCard, X } from "lucide-react";
import { format, parseISO, addMonths } from "date-fns";
import { es } from "date-fns/locale";
import { PAYMENT_METHODS, PAYMENT_STATUSES } from "@/lib/constants";
import { Separator } from "@/components/ui/separator";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";

const paymentFormSchema = z.object({
  memberId: z.string().min(1, "Debes seleccionar un miembro."),
  paymentDate: z.date({ required_error: "La fecha de pago es requerida." }),
  amount: z.coerce.number().min(0.01, "El monto debe ser mayor a cero."),
  paymentMethod: z.enum(PAYMENT_METHODS),
  coveredPeriodStart: z.date({ required_error: "Fecha de inicio requerida." }),
  coveredPeriodEnd: z.date({ required_error: "Fecha de fin requerida." }),
  status: z.enum(PAYMENT_STATUSES),
  notes: z.string().optional().or(z.literal('')),
}).refine(data => data.coveredPeriodEnd >= data.coveredPeriodStart, { 
  message: "La fecha de fin no puede ser anterior a la de inicio.", 
  path: ["coveredPeriodEnd"] 
});

type PaymentFormValues = z.infer<typeof paymentFormSchema>;

interface PaymentFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  paymentItem: PaymentRecord | null;
  members: AdminMember[];
  onSubmit: (data: any) => void;
  initialMemberInfo?: { id: string; name: string } | null;
}

export function PaymentFormDialog({ isOpen, onOpenChange, paymentItem, members, onSubmit, initialMemberInfo }: PaymentFormDialogProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  
  const [isPaymentDateOpen, setIsPaymentDateOpen] = useState(false);
  const [isStartDateOpen, setIsStartDateOpen] = useState(false);
  const [isEndDateOpen, setIsEndDateOpen] = useState(false);

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: { 
      amount: 0, 
      paymentMethod: "Efectivo", 
      status: "Pagado", 
      paymentDate: new Date(),
      coveredPeriodStart: new Date(),
      coveredPeriodEnd: addMonths(new Date(), 1),
      memberId: "",
    },
  });

  useEffect(() => {
    if (!isOpen) {
      console.log("[PaymentFormDialog] Closing, cleaning pointer events...");
      const timer = setTimeout(() => {
        document.body.style.pointerEvents = 'auto';
      }, 300);
      return () => clearTimeout(timer);
    } else {
      console.log("[PaymentFormDialog] Opened for payment:", paymentItem?.id || "New");
    }
  }, [isOpen, paymentItem]);

  const watchedMemberId = form.watch("memberId");
  const selectedMember = useMemo(() => {
    if (!watchedMemberId) return null;
    return members.find(m => m.id === watchedMemberId);
  }, [members, watchedMemberId]);

  const paymentDate = form.watch("paymentDate");
  useEffect(() => {
    if (paymentDate && !paymentItem && isOpen) {
      form.setValue("coveredPeriodStart", paymentDate);
      form.setValue("coveredPeriodEnd", addMonths(paymentDate, 1));
    }
  }, [paymentDate, form, paymentItem, isOpen]);

  useEffect(() => {
    if (isOpen) {
      if (paymentItem) {
        form.reset({
          memberId: paymentItem.memberId,
          paymentDate: parseISO(paymentItem.paymentDate),
          amount: paymentItem.amount,
          paymentMethod: paymentItem.paymentMethod,
          coveredPeriodStart: parseISO(paymentItem.coveredPeriodStart),
          coveredPeriodEnd: parseISO(paymentItem.coveredPeriodEnd),
          status: paymentItem.status,
          notes: paymentItem.notes || "",
        });
      } else if (initialMemberInfo) {
        form.reset({ 
          memberId: initialMemberInfo.id, 
          amount: 0, 
          paymentMethod: "Efectivo", 
          status: "Pagado", 
          paymentDate: new Date(),
          coveredPeriodStart: new Date(),
          coveredPeriodEnd: addMonths(new Date(), 1),
        });
      } else {
        form.reset({ 
          memberId: "", 
          amount: 0, 
          paymentMethod: "Efectivo", 
          status: "Pagado", 
          paymentDate: new Date(),
          coveredPeriodStart: new Date(),
          coveredPeriodEnd: addMonths(new Date(), 1),
        });
      }
      setSearchQuery("");
      setShowResults(false);
    }
  }, [isOpen, paymentItem, initialMemberInfo, form]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return [];
    return members.filter(m => 
      m.name.toLowerCase().includes(q) || 
      (m.dni && m.dni.includes(q))
    ).slice(0, 10);
  }, [members, searchQuery]);

  const handleSubmitCallback: SubmitHandler<PaymentFormValues> = (data) => {
    console.log("[PaymentFormDialog] Submitting payment data...");
    onOpenChange(false);
    const submissionData = {
      ...data,
      paymentDate: format(data.paymentDate, "yyyy-MM-dd"),
      coveredPeriodStart: format(data.coveredPeriodStart, "yyyy-MM-dd"),
      coveredPeriodEnd: format(data.coveredPeriodEnd, "yyyy-MM-dd"),
    };
    if (paymentItem) submissionData.id = paymentItem.id;
    
    setTimeout(() => {
      document.body.style.pointerEvents = 'auto';
      onSubmit(submissionData);
    }, 150);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl h-[90vh] flex flex-col p-0 overflow-hidden shadow-2xl border-2">
        <DialogHeader className="p-6 pb-2 shrink-0">
          <DialogTitle className="text-2xl flex items-center gap-2">
            <CreditCard className="h-6 w-6 text-primary" /> 
            {paymentItem ? "Editar Registro de Pago" : "Registrar Nuevo Pago"}
          </DialogTitle>
          <DialogDescription>
            Registra los ingresos por cuotas. El período se calcula automáticamente a un mes.
          </DialogDescription>
        </DialogHeader>
        <Separator className="shrink-0" />
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitCallback)} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <ScrollArea className="flex-1 w-full" type="always">
              <div className="p-6 space-y-8">
                <div className="space-y-4">
                  <FormField control={form.control} name="memberId" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Miembro / Cliente</FormLabel>
                      {field.value ? (
                        <div className="flex items-center justify-between p-4 border-2 border-primary/20 rounded-lg bg-primary/5 shadow-sm">
                          <div>
                            <p className="font-bold text-lg text-primary">{selectedMember?.name || "Cargando miembro..."}</p>
                            <p className="text-sm text-muted-foreground">DNI: {selectedMember?.dni || "N/A"}</p>
                          </div>
                          <Button variant="ghost" onClick={() => field.onChange("")} size="icon" className="text-destructive hover:bg-destructive/10">
                            <X className="h-5 w-5" />
                          </Button>
                        </div>
                      ) : (
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                          <Input 
                            placeholder="Buscar miembro por nombre o DNI..." 
                            className="pl-10 h-12 text-lg" 
                            value={searchQuery} 
                            onChange={(e) => { setSearchQuery(e.target.value); setShowResults(true); }} 
                          />
                          {showResults && searchQuery && (
                            <div className="absolute font-sans z-[1001] w-full mt-1 border rounded-md bg-background shadow-2xl max-h-60 overflow-y-auto">
                              {filteredMembers.length > 0 ? filteredMembers.map(m => (
                                <button 
                                  key={m.id} 
                                  type="button" 
                                  className="w-full text-left px-4 py-3 hover:bg-primary/10 transition-colors text-sm border-b last:border-0 flex flex-col" 
                                  onPointerDown={(e) => { 
                                    e.preventDefault(); 
                                    field.onChange(m.id); 
                                    setShowResults(false); 
                                    setSearchQuery("");
                                  }}
                                >
                                  <span className="font-semibold">{m.name}</span>
                                  <span className="text-xs text-muted-foreground">DNI: {m.dni}</span>
                                </button>
                              )) : (
                                <div className="p-4 text-center text-muted-foreground text-sm">No se encontraron miembros</div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <FormField control={form.control} name="amount" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Monto a Cobrar ($)</FormLabel>
                      <FormControl><Input type="number" step="0.01" {...field} className="h-11 font-mono text-lg" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="paymentDate" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="mb-2">Fecha de Pago</FormLabel>
                      <Popover open={isPaymentDateOpen} onOpenChange={setIsPaymentDateOpen} modal={false}>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full h-11 text-left justify-between border-2">
                            {field.value ? format(field.value, "dd/MM/yyyy") : "Seleccionar fecha"}
                            <CalendarIcon className="h-4 w-4 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent align="start" className="w-auto p-0 z-[1002] pointer-events-auto" onInteractOutside={(e) => e.preventDefault()}>
                          <Calendar 
                            mode="single" 
                            selected={field.value} 
                            onSelect={(date) => {
                              field.onChange(date);
                              setIsPaymentDateOpen(false);
                            }} 
                            initialFocus 
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <FormField control={form.control} name="paymentMethod" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Método de Pago</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value} modal={false}>
                        <FormControl><SelectTrigger className="h-11 border-2"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent className="z-[1002]">{PAYMENT_METHODS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="status" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estado del Pago</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value} modal={false}>
                        <FormControl><SelectTrigger className="h-11 border-2"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent className="z-[1002]">{PAYMENT_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="p-4 bg-muted/30 rounded-lg border-2 border-dashed border-muted-foreground/20 space-y-6">
                  <h4 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center">
                    <CalendarIcon className="mr-2 h-4 w-4" /> Período de Membresía Cubierto
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <FormField control={form.control} name="coveredPeriodStart" render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel className="mb-2">Desde (Inicio)</FormLabel>
                        <Popover open={isStartDateOpen} onOpenChange={setIsStartDateOpen} modal={false}>
                          <PopoverTrigger asChild>
                            <Button variant="outline" className="h-11 text-left justify-between bg-background">
                              {field.value ? format(field.value, "dd/MM/yyyy") : "Fecha inicio"}
                              <CalendarIcon className="h-4 w-4 opacity-50" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent align="start" className="w-auto p-0 z-[1002] pointer-events-auto" onInteractOutside={(e) => e.preventDefault()}>
                            <Calendar 
                              mode="single" 
                              selected={field.value} 
                              onSelect={(date) => {
                                field.onChange(date);
                                setIsStartDateOpen(false);
                              }} 
                              initialFocus 
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="coveredPeriodEnd" render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel className="mb-2">Hasta (Vencimiento)</FormLabel>
                        <Popover open={isEndDateOpen} onOpenChange={setIsEndDateOpen} modal={false}>
                          <PopoverTrigger asChild>
                            <Button variant="outline" className="h-11 text-left justify-between bg-background">
                              {field.value ? format(field.value, "dd/MM/yyyy") : "Fecha fin"}
                              <CalendarIcon className="h-4 w-4 opacity-50" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent align="start" className="w-auto p-0 z-[1002] pointer-events-auto" onInteractOutside={(e) => e.preventDefault()}>
                            <Calendar 
                              mode="single" 
                              selected={field.value} 
                              onSelect={(date) => {
                                field.onChange(date);
                                setIsEndDateOpen(false);
                              }} 
                              initialFocus 
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                </div>

                <FormField control={form.control} name="notes" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notas y Observaciones</FormLabel>
                    <FormControl><Textarea {...field} placeholder="Detalles adicionales, número de recibo, etc..." rows={3} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <ScrollBar orientation="vertical" />
                <ScrollBar orientation="horizontal" />
              </div>
            </ScrollArea>
            
            <Separator className="shrink-0" />
            
            <DialogFooter className="p-6 shrink-0 bg-background flex flex-col sm:flex-row gap-3">
              <DialogClose asChild><Button variant="ghost" className="px-6 h-11">Cancelar</Button></DialogClose>
              <Button type="submit" className="px-10 h-11 font-bold text-lg">Guardar Registro de Pago</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
