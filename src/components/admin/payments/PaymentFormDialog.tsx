
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { PaymentRecord, AdminMember, PaymentMethod, PaymentStatus } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarIcon, Search, User, CreditCard, DollarSign, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { PAYMENT_METHODS, PAYMENT_STATUSES } from "@/lib/constants";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";

const paymentFormSchema = z.object({
  memberId: z.string().min(1, "Debe seleccionar un miembro."),
  paymentDate: z.date({ required_error: "La fecha de pago es requerida." }),
  amount: z.coerce.number().min(0.01, "El monto debe ser mayor a cero."),
  paymentMethod: z.enum(PAYMENT_METHODS, {
    errorMap: () => ({ message: "Debe seleccionar un método de pago válido." }),
  }),
  coveredPeriodStart: z.date({ required_error: "La fecha de inicio es requerida." }),
  coveredPeriodEnd: z.date({ required_error: "La fecha de fin es requerida." }),
  status: z.enum(PAYMENT_STATUSES, {
    errorMap: () => ({ message: "Debe seleccionar un estado válido." }),
  }),
  notes: z.string().max(500, "Máximo 500 caracteres.").optional().or(z.literal('')),
}).refine(data => data.coveredPeriodEnd >= data.coveredPeriodStart, {
  message: "La fecha de fin no puede ser anterior a la de inicio.",
  path: ["coveredPeriodEnd"],
});

type PaymentFormValues = z.infer<typeof paymentFormSchema>;

interface PaymentFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  paymentItem: PaymentRecord | null;
  members: AdminMember[];
  onSubmit: (data: Omit<PaymentRecord, 'id' | 'memberName'> | PaymentRecord) => void;
  initialMemberInfo?: { id: string; name: string } | null;
}

export function PaymentFormDialog({ 
  isOpen, 
  onOpenChange, 
  paymentItem, 
  members, 
  onSubmit, 
  initialMemberInfo 
}: PaymentFormDialogProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);

  const initialDefaultValues = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, today.getDate());
    return {
      memberId: "",
      paymentDate: today,
      amount: 0,
      paymentMethod: "Efectivo" as PaymentMethod,
      coveredPeriodStart: today,
      coveredPeriodEnd: nextMonth,
      status: "Pagado" as PaymentStatus,
      notes: "",
    };
  }, []);

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: initialDefaultValues,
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
        const defaultVals = { ...initialDefaultValues };
        if (initialMemberInfo) { 
          defaultVals.memberId = initialMemberInfo.id;
        }
        form.reset(defaultVals);
      }
      setSearchQuery("");
      setShowResults(false);
    }
  }, [paymentItem, isOpen, form, initialDefaultValues, initialMemberInfo]);

  const filteredMembers = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return [];
    return members.filter(m => 
      m.name.toLowerCase().includes(query) || 
      (m.dni && m.dni.includes(query))
    );
  }, [members, searchQuery]);

  const handleSubmitCallback: SubmitHandler<PaymentFormValues> = (data) => {
    const submissionData = {
      ...data,
      paymentDate: format(data.paymentDate, "yyyy-MM-dd"),
      coveredPeriodStart: format(data.coveredPeriodStart, "yyyy-MM-dd"),
      coveredPeriodEnd: format(data.coveredPeriodEnd, "yyyy-MM-dd"),
    };

    if (paymentItem) {
      onSubmit({ ...paymentItem, ...submissionData });
    } else {
      onSubmit(submissionData as Omit<PaymentRecord, 'id' | 'memberName'>);
    }
    onOpenChange(false);
  };

  const selectedMember = members.find(m => m.id === form.watch("memberId"));

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[95vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2">
          <DialogTitle className="text-2xl flex items-center gap-2">
            <CreditCard className="h-6 w-6 text-primary" />
            {paymentItem ? "Editar Pago" : "Registrar Nuevo Pago"}
          </DialogTitle>
          <DialogDescription>
            Ingresa la información para registrar el pago de una cuota.
          </DialogDescription>
        </DialogHeader>
        
        <Separator />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitCallback)} className="flex-1 overflow-hidden flex flex-col">
            <ScrollArea className="flex-1 max-h-[60vh] px-6 py-4">
              <div className="space-y-6">
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                    <User className="h-4 w-4" /> Información del Miembro
                  </h3>
                  
                  <FormField
                    control={form.control}
                    name="memberId"
                    render={({ field }) => (
                      <FormItem className="relative">
                        <FormLabel>Buscar Miembro</FormLabel>
                        <FormControl>
                          <div className="space-y-2">
                            {field.value ? (
                              <div className="flex items-center justify-between p-4 border-2 rounded-lg bg-primary/5 border-primary/30">
                                <div>
                                  <p className="font-bold text-lg text-primary">{selectedMember?.name}</p>
                                  <p className="text-sm text-muted-foreground">DNI: {selectedMember?.dni}</p>
                                </div>
                                <Button 
                                  type="button" 
                                  variant="outline" 
                                  size="sm" 
                                  onPointerDown={(e) => {
                                    e.preventDefault();
                                    field.onChange("");
                                    setSearchQuery("");
                                  }}
                                >
                                  <X className="h-4 w-4 mr-1" /> Cambiar
                                </Button>
                              </div>
                            ) : (
                              <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                                <Input
                                  placeholder="Escribe Nombre o DNI para buscar..."
                                  className="pl-10 h-12 text-lg border-2"
                                  value={searchQuery}
                                  onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    setShowResults(true);
                                  }}
                                  onFocus={() => setShowResults(true)}
                                />
                                {showResults && searchQuery.length > 0 && (
                                  <Card className="absolute z-[100] w-full mt-1 shadow-2xl border-2 overflow-hidden bg-background">
                                    <ScrollArea className="max-h-[250px]">
                                      {filteredMembers.length > 0 ? (
                                        <div className="p-1">
                                          {filteredMembers.map(m => (
                                            <button
                                              key={m.id}
                                              type="button"
                                              onPointerDown={(e) => {
                                                e.preventDefault();
                                                field.onChange(m.id);
                                                setShowResults(false);
                                                setSearchQuery("");
                                              }}
                                              className="w-full text-left px-4 py-3 hover:bg-accent rounded-sm flex flex-col transition-colors border-b last:border-0"
                                            >
                                              <span className="font-bold text-base">{m.name}</span>
                                              <span className="text-sm text-muted-foreground">DNI: {m.dni || "N/A"}</span>
                                            </button>
                                          ))}
                                        </div>
                                      ) : (
                                        <div className="p-6 text-center text-muted-foreground italic">
                                          Sin resultados para "{searchQuery}"
                                        </div>
                                      )}
                                    </ScrollArea>
                                  </Card>
                                )}
                              </div>
                            )}
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <Separator />

                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                    <DollarSign className="h-4 w-4" /> Detalles del Pago
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="amount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Monto ($)</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xl font-bold">$</span>
                              <Input type="number" step="0.01" className="pl-8 h-12 text-2xl font-bold text-primary" {...field} />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="paymentDate"
                      render={({ field }) => (
                        <FormItem className="flex flex-col">
                          <FormLabel>Fecha de Pago</FormLabel>
                          <Popover modal={true}>
                            <PopoverTrigger asChild>
                              <FormControl>
                                <Button variant="outline" className={cn("w-full h-12 pl-3 text-left font-normal border-2", !field.value && "text-muted-foreground")}>
                                  {field.value ? format(field.value, "PPP", { locale: es }) : "Elegir fecha"}
                                  <CalendarIcon className="ml-auto h-5 w-5 opacity-50" />
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start" onOpenAutoFocus={(e) => e.preventDefault()}>
                              <Calendar mode="single" selected={field.value} onSelect={field.onChange} disabled={(date) => date > new Date() || date < new Date("2000-01-01")} initialFocus />
                            </PopoverContent>
                          </Popover>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="paymentMethod"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Método de Pago</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="h-12 border-2">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {PAYMENT_METHODS.map(method => (
                                <SelectItem key={method} value={method}>{method}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="status"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Estado</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="h-12 border-2">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {PAYMENT_STATUSES.map(status => (
                                <SelectItem key={status} value={status}>{status}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <Separator />

                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                    <CalendarIcon className="h-4 w-4" /> Período Cubierto
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="coveredPeriodStart"
                      render={({ field }) => (
                        <FormItem className="flex flex-col">
                          <FormLabel>Inicio</FormLabel>
                          <Popover modal={true}>
                            <PopoverTrigger asChild>
                              <FormControl>
                                <Button variant="outline" className={cn("w-full h-12 pl-3 text-left font-normal border-2", !field.value && "text-muted-foreground")}>
                                  {field.value ? format(field.value, "PPP", { locale: es }) : "Elegir fecha"}
                                  <CalendarIcon className="ml-auto h-5 w-5 opacity-50" />
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start" onOpenAutoFocus={(e) => e.preventDefault()}>
                              <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                            </PopoverContent>
                          </Popover>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="coveredPeriodEnd"
                      render={({ field }) => (
                        <FormItem className="flex flex-col">
                          <FormLabel>Fin</FormLabel>
                          <Popover modal={true}>
                            <PopoverTrigger asChild>
                              <FormControl>
                                <Button variant="outline" className={cn("w-full h-12 pl-3 text-left font-normal border-2", !field.value && "text-muted-foreground")}>
                                  {field.value ? format(field.value, "PPP", { locale: es }) : "Elegir fecha"}
                                  <CalendarIcon className="ml-auto h-5 w-5 opacity-50" />
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start" onOpenAutoFocus={(e) => e.preventDefault()}>
                              <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                            </PopoverContent>
                          </Popover>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <Separator />

                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notas</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Observaciones..." className="resize-none border-2" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </ScrollArea>
            
            <Separator />

            <DialogFooter className="p-6 bg-background">
              <div className="flex justify-end gap-3 w-full">
                <DialogClose asChild><Button variant="ghost" type="button">Cancelar</Button></DialogClose>
                <Button onClick={form.handleSubmit(handleSubmitCallback)} className="font-bold">
                  {paymentItem ? "Guardar Cambios" : "Confirmar y Registrar"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
