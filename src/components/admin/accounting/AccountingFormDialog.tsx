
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
import { CalendarIcon, Check, Search, X, Landmark, TrendingUp, TrendingDown, Tag } from "lucide-react";
import { cn } from "@/lib/utils";
import { format, parseISO, isValid } from "date-fns";
import { es } from "date-fns/locale";
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES } from "@/lib/constants";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMembers } from "@/hooks/useMembers";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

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
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2 shrink-0">
          <DialogTitle className="text-2xl flex items-center gap-2">
            <Landmark className="h-6 w-6 text-primary" />
            {entry ? "Editar Movimiento Contable" : "Registrar Nuevo Movimiento"}
          </DialogTitle>
          <DialogDescription>Completa los detalles del asiento en el libro mayor.</DialogDescription>
        </DialogHeader>
        
        <Separator className="shrink-0" />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitCallback)} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <ScrollArea className="flex-1 w-full">
              <div className="p-6 space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <FormField
                    control={form.control}
                    name="date"
                    render={({ field }) => (
                      <FormItem className="flex flex-col"> 
                        <FormLabel className="text-base font-semibold mb-2 flex items-center gap-2"><CalendarIcon className="h-4 w-4" /> Fecha del Movimiento</FormLabel>
                        <Popover modal={true}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button variant="outline" className={cn("w-full h-12 pl-4 text-left font-medium border-2", !field.value && "text-muted-foreground")}>
                                {field.value ? format(field.value, "PPP", { locale: es }) : "Elegir fecha"}
                                <CalendarIcon className="ml-auto h-5 w-5 opacity-50" />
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
                        <FormLabel className="text-base font-semibold flex items-center gap-2">
                          {field.value === 'Ingreso' ? <TrendingUp className="h-4 w-4 text-green-600" /> : <TrendingDown className="h-4 w-4 text-red-600" />}
                          Tipo de Transacción
                        </FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl><SelectTrigger className="h-12 border-2 text-lg font-bold"><SelectValue /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="Ingreso" className="text-green-600 font-bold">Ingreso (+)</SelectItem>
                            <SelectItem value="Gasto" className="text-red-600 font-bold">Gasto (-)</SelectItem>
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
                      <FormLabel className="text-base font-semibold flex items-center gap-2"><Tag className="h-4 w-4" /> Categoría Contable</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger className="h-12 border-2 text-lg"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          {categoryOptions.map(cat => (
                            <SelectItem key={cat} value={cat} className="text-base py-3">{cat}</SelectItem>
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
                      <FormItem className="relative border-2 border-primary/20 p-5 rounded-xl bg-primary/5">
                        <FormLabel className="font-bold text-primary">Vincular a Miembro</FormLabel>
                        <FormControl>
                          <div className="space-y-3">
                            {field.value ? (
                              <div className="flex items-center justify-between p-3 border rounded-lg bg-background shadow-sm">
                                <div>
                                  <p className="font-bold text-lg leading-tight">{selectedMember?.name}</p>
                                  <p className="text-xs text-muted-foreground font-mono">DNI: {selectedMember?.dni}</p>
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
                                  className="text-destructive h-10 px-4"
                                >
                                  <X className="h-4 w-4 mr-2" /> Cambiar
                                </Button>
                              </div>
                            ) : (
                              <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-6 w-6 text-muted-foreground" />
                                <Input
                                  placeholder="Escribe Nombre o DNI..."
                                  className="pl-11 h-14 text-xl border-2 shadow-inner bg-background"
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
                                              className="w-full text-left px-5 py-4 hover:bg-accent rounded-sm flex flex-col transition-colors border-b last:border-0"
                                            >
                                              <span className="font-bold text-lg leading-tight">{m.name}</span>
                                              <span className="text-sm text-muted-foreground font-mono">DNI: {m.dni || "N/A"}</span>
                                            </button>
                                          ))}
                                        </div>
                                      ) : (
                                        <div className="p-8 text-center text-muted-foreground">Sin resultados.</div>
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
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-base font-semibold">Descripción del Movimiento</FormLabel>
                        <FormControl><Input placeholder="Ej: Venta de batido de proteínas" className="h-12 border-2 text-lg" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="amount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-base font-semibold">Monto Total ($)</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground text-2xl font-bold">$</span>
                            <Input type="number" step="0.01" className="pl-10 h-12 text-2xl font-bold text-primary border-2" {...field} />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {transactionType === "Gasto" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <FormField
                      control={form.control}
                      name="supplier"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-base font-semibold">Proveedor / Acreedor</FormLabel>
                          <FormControl><Input placeholder="Nombre de la empresa o persona" className="h-12 border-2" {...field} value={field.value || ''} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="invoiceNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-base font-semibold">Número de Comprobante / Factura</FormLabel>
                          <FormControl><Input placeholder="Ej: 0001-00001234" className="h-12 border-2 font-mono" {...field} value={field.value || ''}/></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}
                
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Notas y Observaciones</FormLabel>
                      <FormControl><Textarea placeholder="Información adicional relevante..." className="border-2 min-h-[100px] text-base resize-none" {...field} value={field.value || ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </ScrollArea>
            
            <Separator className="shrink-0" />

            <DialogFooter className="p-6 bg-background shrink-0">
              <div className="flex justify-end gap-4 w-full">
                <DialogClose asChild><Button type="button" variant="ghost" className="h-12 px-8 text-lg">Cancelar</Button></DialogClose>
                <Button type="submit" className="h-12 px-12 font-bold text-lg shadow-xl">
                  {entry ? "Guardar Cambios" : "Registrar en el Libro"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
