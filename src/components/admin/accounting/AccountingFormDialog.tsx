
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { AccountingEntry } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon, Landmark } from "lucide-react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES } from "@/lib/constants";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

const accountingFormSchema = z.object({
  date: z.date({ required_error: "Requerida." }),
  type: z.enum(['Ingreso', 'Gasto']),
  category: z.string().min(1, "Requerida."),
  description: z.string().min(3).max(200),
  amount: z.coerce.number().min(0.01),
  memberId: z.string().nullable().optional(),
  supplier: z.string().nullable().optional(),
  invoiceNumber: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

type AccountingFormValues = z.infer<typeof accountingFormSchema>;

interface AccountingFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  entry: AccountingEntry | null;
  onSubmit: (data: any) => void;
}

export function AccountingFormDialog({ isOpen, onOpenChange, entry, onSubmit }: AccountingFormDialogProps) {
  const [isDateOpen, setIsDateOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      const timer = setTimeout(() => {
        if (document.body.style.pointerEvents === 'none') {
          document.body.style.pointerEvents = 'auto';
        }
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const form = useForm<AccountingFormValues>({
    resolver: zodResolver(accountingFormSchema),
    defaultValues: { date: new Date(), type: "Ingreso", category: INCOME_CATEGORIES[0], amount: 0 },
  });

  useEffect(() => {
    if (isOpen) {
      if (entry) {
        form.reset({
          date: parseISO(entry.date),
          type: entry.type,
          category: entry.category,
          description: entry.description,
          amount: entry.amount,
          memberId: entry.memberId || null,
          supplier: entry.supplier || null,
          invoiceNumber: entry.invoiceNumber || null,
          notes: entry.notes || null,
        });
      } else {
        form.reset({ date: new Date(), type: "Ingreso", category: INCOME_CATEGORIES[0], amount: 0 });
      }
    }
  }, [entry, isOpen, form]);

  const handleSubmitCallback: SubmitHandler<AccountingFormValues> = (data) => {
    onOpenChange(false);
    const submissionData = {
      ...data,
      date: format(data.date, "yyyy-MM-dd"),
    };
    if (entry) submissionData.id = entry.id;
    setTimeout(() => onSubmit(submissionData), 150);
  };
  
  const categoryOptions = form.watch("type") === "Ingreso" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl h-[90vh] flex flex-col p-0 overflow-hidden shadow-2xl border-2">
        <DialogHeader className="p-6 pb-2 shrink-0">
          <DialogTitle className="text-2xl flex items-center gap-2"><Landmark className="h-6 w-6 text-primary" /> {entry ? "Editar Movimiento" : "Nuevo Movimiento"}</DialogTitle>
          <DialogDescription>
            Completa los datos del movimiento contable para mantener el registro de ingresos y egresos al día.
          </DialogDescription>
        </DialogHeader>
        <Separator className="shrink-0" />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitCallback)} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <ScrollArea className="flex-1 w-full" type="always">
              <div className="p-6 space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <FormField control={form.control} name="date" render={({ field }) => (
                    <FormItem className="flex flex-col"> 
                      <FormLabel>Fecha</FormLabel>
                      <Popover open={isDateOpen} onOpenChange={setIsDateOpen} modal={false}>
                        <PopoverTrigger asChild><Button variant="outline" className="w-full h-11 text-left justify-between">{field.value ? format(field.value, "dd/MM/yyyy") : "Elegir"}<CalendarIcon className="h-4 w-4 opacity-50" /></Button></PopoverTrigger>
                        <PopoverContent onOpenAutoFocus={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()} className="z-[1000] pointer-events-auto">
                          <Calendar 
                            mode="single" 
                            selected={field.value} 
                            onSelect={(date) => {
                              field.onChange(date);
                              setIsDateOpen(false);
                            }} 
                            initialFocus 
                          />
                        </PopoverContent>
                      </Popover>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="type" render={({ field }) => (
                    <FormItem><FormLabel>Tipo</FormLabel><Select onValueChange={field.onChange} value={field.value} modal={false}><FormControl><SelectTrigger className="h-11"><SelectValue /></SelectTrigger></FormControl><SelectContent className="z-[1000]"><SelectItem value="Ingreso">Ingreso (+)</SelectItem><SelectItem value="Gasto">Gasto (-)</SelectItem></SelectContent></Select></FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="category" render={({ field }) => (
                  <FormItem><FormLabel>Categoría</FormLabel><Select onValueChange={field.onChange} value={field.value} modal={false}><FormControl><SelectTrigger className="h-11"><SelectValue /></SelectTrigger></FormControl><SelectContent className="z-[1000]">{categoryOptions.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}</SelectContent></Select></FormItem>
                )} />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <FormField control={form.control} name="description" render={({ field }) => (
                    <FormItem><FormLabel>Descripción</FormLabel><FormControl><Input {...field} className="h-11" /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name="amount" render={({ field }) => (
                    <FormItem><FormLabel>Monto ($)</FormLabel><FormControl><Input type="number" step="0.01" {...field} className="h-11" /></FormControl></FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="notes" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notas</FormLabel>
                    <FormControl><Textarea {...field} value={field.value || ''} rows={3} /></FormControl>
                  </FormItem>
                )} />
                <ScrollBar orientation="vertical" />
                <ScrollBar orientation="horizontal" />
              </div>
            </ScrollArea>
            <Separator className="shrink-0" />
            <DialogFooter className="p-6 shrink-0 bg-background">
              <DialogClose asChild><Button variant="ghost" className="px-6 h-11">Cancelar</Button></DialogClose>
              <Button type="submit" className="px-10 h-11 font-bold">Guardar Movimiento</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
