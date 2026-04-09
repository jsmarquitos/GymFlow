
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

  // Asegurar liberación de puntero al cerrar
  useEffect(() => {
    if (!isOpen) {
      const timer = setTimeout(() => {
        document.body.style.pointerEvents = 'auto';
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: { amount: 0, paymentMethod: "Efectivo", status: "Pagado", paymentDate: new Date(), coveredPeriodStart: new Date(), coveredPeriodEnd: addMonths(new Date(), 1), memberId: "" },
  });

  const watchedMemberId = form.watch("memberId");
  const selectedMember = useMemo(() => {
    const idToFind = watchedMemberId || paymentItem?.memberId;
    if (!idToFind) return null;
    return members.find(m => m.id === idToFind);
  }, [members, watchedMemberId, paymentItem?.memberId]);

  // Automatizar cálculo de período
  const paymentDate = form.watch("paymentDate");
  useEffect(() => {
    if (paymentDate && isOpen) {
      form.setValue("coveredPeriodStart", paymentDate);
      form.setValue("coveredPeriodEnd", addMonths(paymentDate, 1));
    }
  }, [paymentDate, form, isOpen]);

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
          amount: 0, paymentMethod: "Efectivo", status: "Pagado", 
          paymentDate: new Date(), coveredPeriodStart: new Date(), coveredPeriodEnd: addMonths(new Date(), 1) 
        });
      }
      setSearchQuery("");
      setShowResults(false);
    }
  }, [isOpen, paymentItem, initialMemberInfo, form]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return [];
    return members.filter(m => m.name.toLowerCase().includes(q) || (m.dni && m.dni.includes(q))).slice(0, 10);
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
    setTimeout(() => {
      document.body.style.pointerEvents = 'auto';
      onSubmit(submissionData);
    }, 150);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl h-[90vh] flex flex-col p-0 overflow-hidden shadow-2xl border-2">
        <DialogHeader className="p-6 pb-2 shrink-0">
          <DialogTitle className="text-2xl flex items-center gap-2"><CreditCard className="h-6 w-6 text-primary" /> {paymentItem ? "Editar Pago" : "Nuevo Pago"}</DialogTitle>
          <DialogDescription>Registra el ingreso. Al elegir fecha, el período se calcula a un mes.</DialogDescription>
        </DialogHeader>
        <Separator className="shrink-0" />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitCallback)} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <ScrollArea className="flex-1 w-full" type="always">
              <div className="p-6 space-y-8">
                <FormField control={form.control} name="memberId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Miembro</FormLabel>
                    {(field.value || paymentItem?.memberId) ? (
                      <div className="flex items-center justify-between p-4 border-2 rounded-lg bg-primary/5">
                        <div><p className="font-bold">{selectedMember?.name || "Cargando..."}</p><p className="text-xs">DNI: {selectedMember?.dni}</p></div>
                        <Button variant="ghost" size="icon" onClick={() => field.onChange("")} className="text-destructive"><X className="h-5 w-5" /></Button>
                      </div>
                    ) : (
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="Buscar por nombre o DNI..." className="pl-10" value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setShowResults(true); }} />
                        {showResults && searchQuery && (
                          <div className="absolute z-[1001] w-full mt-1 border rounded bg-background shadow-2xl max-h-48 overflow-y-auto">
                            {filteredMembers.map(m => (
                              <button key={m.id} type="button" className="w-full text-left px-4 py-2 hover:bg-accent text-sm border-b last:border-0" onPointerDown={(e) => { e.preventDefault(); field.onChange(m.id); setShowResults(false); }}>{m.name} - {m.dni}</button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <FormField control={form.control} name="amount" render={({ field }) => (
                    <FormItem><FormLabel>Monto ($)</FormLabel><FormControl><Input type="number" step="0.01" {...field} className="h-11" /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name="paymentDate" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Fecha de Pago</FormLabel>
                      <Popover open={isPaymentDateOpen} onOpenChange={setIsPaymentDateOpen} modal={false}>
                        <PopoverTrigger asChild><Button variant="outline" className="w-full h-11 text-left justify-between">{field.value ? format(field.value, "dd/MM/yyyy") : "Elegir"}<CalendarIcon className="h-4 w-4 opacity-50" /></Button></PopoverTrigger>
                        <PopoverContent align="start" className="z-[1002] pointer-events-auto" onInteractOutside={(e) => e.preventDefault()}><Calendar mode="single" selected={field.value} onSelect={(d) => { field.onChange(d); setIsPaymentDateOpen(false); }} initialFocus /></PopoverContent>
                      </Popover>
                    </FormItem>
                  )} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <FormField control={form.control} name="coveredPeriodStart" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Desde (Vigencia)</FormLabel>
                      <Popover open={isStartDateOpen} onOpenChange={setIsStartDateOpen} modal={false}>
                        <PopoverTrigger asChild><Button variant="outline" className="h-11 text-left justify-between">{field.value ? format(field.value, "dd/MM/yyyy") : "Elegir"}</Button></PopoverTrigger>
                        <PopoverContent align="start" className="z-[1002] pointer-events-auto" onInteractOutside={(e) => e.preventDefault()}><Calendar mode="single" selected={field.value} onSelect={(d) => { field.onChange(d); setIsStartDateOpen(false); }} initialFocus /></PopoverContent>
                      </Popover>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="coveredPeriodEnd" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Hasta (Vencimiento)</FormLabel>
                      <Popover open={isEndDateOpen} onOpenChange={setIsEndDateOpen} modal={false}>
                        <PopoverTrigger asChild><Button variant="outline" className="h-11 text-left justify-between">{field.value ? format(field.value, "dd/MM/yyyy") : "Elegir"}</Button></PopoverTrigger>
                        <PopoverContent align="start" className="z-[1002] pointer-events-auto" onInteractOutside={(e) => e.preventDefault()}><Calendar mode="single" selected={field.value} onSelect={(d) => { field.onChange(d); setIsEndDateOpen(false); }} initialFocus /></PopoverContent>
                      </Popover>
                    </FormItem>
                  )} />
                </div>
                <ScrollBar orientation="vertical" />
              </div>
            </ScrollArea>
            <Separator className="shrink-0" />
            <DialogFooter className="p-6 shrink-0 bg-background">
              <DialogClose asChild><Button variant="ghost" className="px-6 h-11">Cancelar</Button></DialogClose>
              <Button type="submit" className="px-10 h-11 font-bold">Guardar Pago</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
