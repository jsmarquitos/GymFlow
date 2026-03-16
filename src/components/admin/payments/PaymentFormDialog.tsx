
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
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { PAYMENT_METHODS, PAYMENT_STATUSES } from "@/lib/constants";
import { Separator } from "@/components/ui/separator";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";

const paymentFormSchema = z.object({
  memberId: z.string().min(1, "Selecciona un miembro."),
  paymentDate: z.date({ required_error: "Requerida." }),
  amount: z.coerce.number().min(0.01, "Monto mayor a cero."),
  paymentMethod: z.enum(PAYMENT_METHODS),
  coveredPeriodStart: z.date({ required_error: "Inicio requerido." }),
  coveredPeriodEnd: z.date({ required_error: "Fin requerido." }),
  status: z.enum(PAYMENT_STATUSES),
  notes: z.string().optional().or(z.literal('')),
}).refine(data => data.coveredPeriodEnd >= data.coveredPeriodStart, { message: "Fin no puede ser anterior a inicio.", path: ["coveredPeriodEnd"] });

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
  
  // Estados para controlar el cierre de los calendarios
  const [isPaymentDateOpen, setIsPaymentDateOpen] = useState(false);
  const [isStartDateOpen, setIsStartDateOpen] = useState(false);
  const [isEndDateOpen, setIsEndDateOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      const timer = setTimeout(() => {
        if (document.body.style.pointerEvents === 'none') {
          console.log("[PaymentFormDialog] Restaurando puntero del ratón por seguridad.");
          document.body.style.pointerEvents = 'auto';
        }
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: { 
      amount: 0, 
      paymentMethod: "Efectivo", 
      status: "Pagado", 
      paymentDate: new Date(),
      coveredPeriodStart: new Date(),
      coveredPeriodEnd: new Date(),
    },
  });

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
      } else {
        form.reset({ 
          memberId: initialMemberInfo?.id || "", 
          amount: 0, 
          paymentMethod: "Efectivo", 
          status: "Pagado", 
          paymentDate: new Date(),
          coveredPeriodStart: new Date(),
          coveredPeriodEnd: new Date(),
        });
      }
      setSearchQuery("");
      setShowResults(false);
    }
  }, [isOpen, paymentItem, initialMemberInfo, form]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return q ? members.filter(m => m.name.toLowerCase().includes(q) || m.dni?.includes(q)) : [];
  }, [members, searchQuery]);

  const handleSubmitCallback: SubmitHandler<PaymentFormValues> = (data) => {
    onOpenChange(false);
    const submissionData = {
      ...data,
      paymentDate: format(data.paymentDate, "yyyy-MM-dd"),
      coveredPeriodStart: format(data.coveredPeriodStart, "yyyy-MM-dd"),
      coveredPeriodEnd: format(data.coveredPeriodEnd, "yyyy-MM-dd"),
    };
    if (paymentItem) submissionData.id = paymentItem.id;
    setTimeout(() => onSubmit(submissionData), 150);
  };

  const selectedMember = members.find(m => m.id === form.watch("memberId"));

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl h-[90vh] flex flex-col p-0 overflow-hidden shadow-2xl border-2">
        <DialogHeader className="p-6 pb-2 shrink-0">
          <DialogTitle className="text-2xl flex items-center gap-2">
            <CreditCard className="h-6 w-6 text-primary" /> 
            {paymentItem ? "Editar Pago" : "Registrar Pago"}
          </DialogTitle>
          <DialogDescription>
            Registra los ingresos por cuotas. Haz clic en el icono de calendario para elegir fechas.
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
                      <FormLabel>Miembro</FormLabel>
                      {field.value ? (
                        <div className="flex items-center justify-between p-3 border rounded bg-primary/5">
                          <span className="font-bold text-lg">{selectedMember?.name}</span>
                          <Button variant="ghost" onClick={() => field.onChange("")} size="icon"><X className="h-4 w-4" /></Button>
                        </div>
                      ) : (
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input placeholder="Buscar miembro por nombre o DNI..." className="pl-9" value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setShowResults(true); }} />
                          {showResults && searchQuery && (
                            <div className="absolute z-[100] w-full mt-1 border rounded bg-background shadow-xl max-h-48 overflow-y-auto">
                              {filteredMembers.map(m => (
                                <button key={m.id} type="button" className="w-full text-left px-4 py-2 hover:bg-accent text-sm border-b last:border-0" onPointerDown={(e) => { e.preventDefault(); field.onChange(m.id); setShowResults(false); }}>{m.name} - {m.dni}</button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <FormField control={form.control} name="amount" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Monto ($)</FormLabel>
                      <FormControl><Input type="number" step="0.01" {...field} className="h-11" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="paymentDate" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="mb-2">Fecha de Pago</FormLabel>
                      <Popover open={isPaymentDateOpen} onOpenChange={setIsPaymentDateOpen} modal={false}>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full h-11 text-left justify-between">
                            {field.value ? format(field.value, "PPP", { locale: es }) : "Elegir fecha"}
                            <CalendarIcon className="h-4 w-4 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent align="start" className="w-auto p-0 z-[1000] pointer-events-auto" onInteractOutside={(e) => e.preventDefault()}>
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
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <FormField control={form.control} name="paymentMethod" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Método de Pago</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value} modal={false}>
                        <FormControl><SelectTrigger className="h-11"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent className="z-[1000]">{PAYMENT_METHODS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="status" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estado</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value} modal={false}>
                        <FormControl><SelectTrigger className="h-11"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent className="z-[1000]">{PAYMENT_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <FormField control={form.control} name="coveredPeriodStart" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="mb-2">Periodo Desde</FormLabel>
                      <Popover open={isStartDateOpen} onOpenChange={setIsStartDateOpen} modal={false}>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="h-11 text-left justify-between">
                            {field.value ? format(field.value, "dd/MM/yyyy") : "Elegir inicio"}
                            <CalendarIcon className="h-4 w-4 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent align="start" className="w-auto p-0 z-[1000] pointer-events-auto" onInteractOutside={(e) => e.preventDefault()}>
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
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="coveredPeriodEnd" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="mb-2">Periodo Hasta</FormLabel>
                      <Popover open={isEndDateOpen} onOpenChange={setIsEndDateOpen} modal={false}>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="h-11 text-left justify-between">
                            {field.value ? format(field.value, "dd/MM/yyyy") : "Elegir fin"}
                            <CalendarIcon className="h-4 w-4 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent align="start" className="w-auto p-0 z-[1000] pointer-events-auto" onInteractOutside={(e) => e.preventDefault()}>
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

                <FormField control={form.control} name="notes" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notas y Observaciones</FormLabel>
                    <FormControl><Textarea {...field} placeholder="Detalles adicionales del pago..." rows={3} /></FormControl>
                  </FormItem>
                )} />
                <ScrollBar orientation="vertical" />
                <ScrollBar orientation="horizontal" />
              </div>
            </ScrollArea>
            
            <Separator className="shrink-0" />
            
            <DialogFooter className="p-6 shrink-0 bg-background">
              <div className="flex justify-end gap-3 w-full">
                <DialogClose asChild><Button variant="ghost" className="px-6 h-11">Cancelar</Button></DialogClose>
                <Button type="submit" className="px-10 h-11 font-bold">Guardar Registro</Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
