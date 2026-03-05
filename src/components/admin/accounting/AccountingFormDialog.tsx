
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
import { CalendarIcon, Check, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { format, parseISO, isValid } from "date-fns";
import { es } from "date-fns/locale";
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES } from "@/lib/constants";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMembers } from "@/hooks/useMembers";
import { Card } from "@/components/ui/card";

const accountingFormSchema = z.object({
  date: z.date({ required_error: "La fecha es requerida." }),
  type: z.enum(['Ingreso', 'Gasto'], { required_error: "El tipo de transacción es requerido." }),
  category: z.string().min(1, "La categoría es requerida."),
  description: z.string().min(3, "La descripción debe tener al menos 3 caracteres.").max(200),
  amount: z.coerce.number().min(0.01, "El monto debe ser mayor a cero."),
  memberId: z.string().nullable().optional(),
  supplier: z.string().max(100).nullable().optional(),
  invoiceNumber: z.string().max(50).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
}).superRefine((data, ctx) => {
  if (data.type === 'Ingreso' && data.category === 'Cuota de Membresía' && !data.memberId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Debe seleccionar un miembro para ingresos por cuota.",
      path: ["memberId"],
    });
  }
});

type AccountingFormValues = z.infer<typeof accountingFormSchema>;

interface AccountingFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  entry: AccountingEntry | null;
  onSubmit: (data: Omit<AccountingEntry, 'id' | 'memberName' | 'relatedPaymentId'> | AccountingEntry) => void;
}

export function AccountingFormDialog({ isOpen, onOpenChange, entry, onSubmit }: AccountingFormDialogProps) {
  const { members } = useMembers();
  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  
  const defaultTransactionDate = useMemo(() => {
    const d = new Date();
    d.setHours(0,0,0,0);
    return d;
  }, []);

  const form = useForm<AccountingFormValues>({
    resolver: zodResolver(accountingFormSchema),
    defaultValues: {
      date: defaultTransactionDate,
      type: "Ingreso",
      category: INCOME_CATEGORIES[0],
      description: "",
      amount: 0,
      memberId: null,
      supplier: null,
      invoiceNumber: null,
      notes: null,
    },
  });

  const transactionType = form.watch("type");

  useEffect(() => {
    if (isOpen) {
      if (entry) {
        form.reset({
          date: isValid(parseISO(entry.date)) ? parseISO(entry.date) : defaultTransactionDate,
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
        form.reset({
          date: defaultTransactionDate,
          type: "Ingreso",
          category: INCOME_CATEGORIES[0],
          description: "",
          amount: 0,
          memberId: null,
          supplier: null,
          invoiceNumber: null,
          notes: null,
        });
      }
      setSearchQuery("");
      setShowResults(false);
    }
  }, [entry, isOpen, form, defaultTransactionDate]);

  const filteredMembers = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return [];
    return members.filter(m => 
      m.name.toLowerCase().includes(query) || 
      (m.dni && m.dni.includes(query))
    );
  }, [members, searchQuery]);

  const handleSubmitCallback: SubmitHandler<AccountingFormValues> = (data) => {
    const submissionData = {
      ...data,
      date: format(data.date, "yyyy-MM-dd"),
      memberId: data.type === 'Ingreso' && data.category === 'Cuota de Membresía' ? data.memberId : null,
      memberName: data.type === 'Ingreso' && data.category === 'Cuota de Membresía' && data.memberId 
                  ? members.find(m => m.id === data.memberId)?.name || null 
                  : null,
      supplier: data.type === 'Gasto' ? data.supplier : null,
      invoiceNumber: data.type === 'Gasto' ? data.invoiceNumber : null,
    };

    if (entry) {
      onSubmit({ ...entry, ...submissionData } as AccountingEntry);
    } else {
      onSubmit(submissionData as Omit<AccountingEntry, 'id' | 'relatedPaymentId'>);
    }
    onOpenChange(false);
  };
  
  const categoryOptions = transactionType === "Ingreso" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const selectedMember = members.find(m => m.id === form.watch("memberId"));

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>{entry ? "Editar Movimiento" : "Añadir Movimiento"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitCallback)} className="py-4">
            <ScrollArea className="h-[calc(80vh-150px)] pr-3">
              <div className="space-y-4 p-1">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="date"
                    render={({ field }) => (
                      <FormItem className="flex flex-col"> 
                        <FormLabel>Fecha</FormLabel>
                        <Popover modal={true}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button variant="outline" className={cn("w-full pl-3 text-left font-normal h-11", !field.value && "text-muted-foreground")}>
                                {field.value ? format(field.value, "PPP", { locale: es }) : "Elegir fecha"}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start" onOpenAutoFocus={(e) => e.preventDefault()}>
                            <Calendar mode="single" selected={field.value} onSelect={field.onChange} disabled={(date) => date > new Date() || date < new Date("2000-01-01")} initialFocus/>
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="type"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tipo</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl><SelectTrigger className="h-11"><SelectValue /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="Ingreso">Ingreso</SelectItem>
                            <SelectItem value="Gasto">Gasto</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Categoría</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger className="h-11"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          {categoryOptions.map(cat => (
                            <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {transactionType === "Ingreso" && form.watch("category") === "Cuota de Membresía" && (
                  <FormField
                    control={form.control}
                    name="memberId"
                    render={({ field }) => (
                      <FormItem className="relative">
                        <FormLabel>Buscar Miembro</FormLabel>
                        <FormControl>
                          <div className="space-y-2">
                            {field.value ? (
                              <div className="flex items-center justify-between p-3 border rounded-md bg-muted/50">
                                <div>
                                  <p className="font-bold">{selectedMember?.name}</p>
                                  <p className="text-xs text-muted-foreground">DNI: {selectedMember?.dni}</p>
                                </div>
                                <Button 
                                  type="button" 
                                  variant="ghost" 
                                  size="sm" 
                                  onPointerDown={(e) => {
                                    e.preventDefault();
                                    field.onChange(null);
                                    setSearchQuery("");
                                  }}
                                >
                                  <X className="h-4 w-4 mr-1" /> Cambiar
                                </Button>
                              </div>
                            ) : (
                              <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                  placeholder="Escribe Nombre o DNI..."
                                  className="pl-9 h-11"
                                  value={searchQuery}
                                  onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    setShowResults(true);
                                  }}
                                  onFocus={() => setShowResults(true)}
                                />
                                {showResults && searchQuery.length > 0 && (
                                  <Card className="absolute z-50 w-full mt-1 shadow-lg border-2 max-h-[200px] overflow-y-auto bg-background">
                                    <div className="p-1">
                                      {filteredMembers.length > 0 ? (
                                        filteredMembers.map(m => (
                                          <button
                                            key={m.id}
                                            type="button"
                                            onPointerDown={(e) => {
                                              e.preventDefault();
                                              field.onChange(m.id);
                                              setShowResults(false);
                                              setSearchQuery("");
                                            }}
                                            className="w-full text-left px-3 py-2 hover:bg-accent rounded-sm flex flex-col transition-colors border-b last:border-0"
                                          >
                                            <span className="font-semibold text-sm">{m.name}</span>
                                            <span className="text-xs text-muted-foreground">DNI: {m.dni || "N/A"}</span>
                                          </button>
                                        ))
                                      ) : (
                                        <div className="p-3 text-center text-xs text-muted-foreground">
                                          Sin resultados.
                                        </div>
                                      )}
                                    </div>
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
                )}

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Descripción</FormLabel>
                      <FormControl><Input placeholder="Ej: Venta de batido" className="h-11" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Monto ($)</FormLabel>
                      <FormControl><Input type="number" step="0.01" className="h-11 text-lg font-semibold" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {transactionType === "Gasto" && (
                  <>
                    <FormField
                      control={form.control}
                      name="supplier"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Proveedor</FormLabel>
                          <FormControl><Input className="h-11" {...field} value={field.value || ''} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="invoiceNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Factura N°</FormLabel>
                          <FormControl><Input className="h-11" {...field} value={field.value || ''}/></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                )}
                
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notas</FormLabel>
                      <FormControl><Textarea {...field} value={field.value || ''} rows={3} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </ScrollArea>
            <DialogFooter className="pt-4 mt-4 border-t">
              <DialogClose asChild><Button type="button" variant="outline" className="h-11 px-6">Cancelar</Button></DialogClose>
              <Button type="submit" className="h-11 px-8">Guardar</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
