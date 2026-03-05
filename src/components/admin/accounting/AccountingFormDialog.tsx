
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { AccountingEntry, TransactionType, AdminMember } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon, Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { format, parseISO, isValid } from "date-fns";
import { es } from "date-fns/locale";
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES } from "@/lib/constants";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMembers } from "@/hooks/useMembers";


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
  const { members, isLoading: isLoadingMembers } = useMembers();
  const [openMemberPopover, setOpenMemberPopover] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  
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
  const currentCategory = form.watch("category");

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
    }
  }, [entry, isOpen, form, defaultTransactionDate]);

  useEffect(() => {
    if (transactionType === "Ingreso" && !INCOME_CATEGORIES.includes(currentCategory as any)) {
      form.setValue("category", INCOME_CATEGORIES[0]);
    } else if (transactionType === "Gasto" && !EXPENSE_CATEGORIES.includes(currentCategory as any)) {
      form.setValue("category", EXPENSE_CATEGORIES[0]);
    }
  }, [transactionType, currentCategory, form]);

  const filteredMembers = useMemo(() => {
    const search = memberSearch.toLowerCase();
    if (!search) return members;
    return members.filter(m => 
      m.name.toLowerCase().includes(search) || 
      (m.dni && m.dni.includes(search))
    );
  }, [members, memberSearch]);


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

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>{entry ? "Editar Movimiento Contable" : "Añadir Nuevo Movimiento"}</DialogTitle>
          <DialogDescription>
            {entry ? "Actualiza los detalles del movimiento." : "Completa la información para registrar un nuevo movimiento."}
          </DialogDescription>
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
                        <FormLabel>Fecha del Movimiento</FormLabel>
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant={"outline"}
                                className={cn("w-full pl-3 text-left font-normal",!field.value && "text-muted-foreground")}>
                                {field.value ? format(field.value, "PPP", { locale: es }) : <span>Elige una fecha</span>}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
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
                        <FormLabel>Tipo de Transacción</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Selecciona un tipo" /></SelectTrigger></FormControl>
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
                        <FormControl><SelectTrigger><SelectValue placeholder="Selecciona una categoría" /></SelectTrigger></FormControl>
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
                      <FormItem className="flex flex-col"> 
                        <FormLabel>Miembro (Opcional para cuotas)</FormLabel>
                        <Popover open={openMemberPopover} onOpenChange={setOpenMemberPopover}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button variant="outline" role="combobox" aria-expanded={openMemberPopover} className={cn("w-full justify-between font-normal",!field.value && "text-muted-foreground")}>
                                {field.value ? (members.find(m => m.id === field.value)?.name || "Miembro seleccionado") : "Selecciona un miembro"}
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent 
                            className="w-[--radix-popover-trigger-width] p-0" 
                            align="start" 
                            onOpenAutoFocus={(e) => e.preventDefault()}
                          >
                            <div className="flex flex-col overflow-hidden bg-popover text-popover-foreground">
                              <div className="flex items-center border-b px-3">
                                <Input
                                  placeholder="Buscar por nombre o DNI..."
                                  className="h-11 w-full border-none bg-transparent py-3 text-sm focus-visible:ring-0"
                                  value={memberSearch}
                                  onChange={(e) => setMemberSearch(e.target.value)}
                                />
                              </div>
                              <ScrollArea className="max-h-[300px] overflow-y-auto">
                                {filteredMembers.length === 0 ? (
                                  <div className="py-6 text-center text-sm text-muted-foreground">No se encontró ningún miembro.</div>
                                ) : (
                                  <div className="p-1">
                                    {filteredMembers.map((member) => (
                                      <div
                                        key={member.id}
                                        className={cn(
                                          "relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground",
                                          member.id === field.value && "bg-accent text-accent-foreground"
                                        )}
                                        onPointerDown={(e) => {
                                          e.preventDefault();
                                          form.setValue("memberId", member.id, { shouldValidate: true, shouldDirty: true });
                                          setOpenMemberPopover(false);
                                          setMemberSearch("");
                                        }}
                                      >
                                        <Check className={cn("mr-2 h-4 w-4", member.id === field.value ? "opacity-100" : "opacity-0")}/>
                                        {member.name} {member.dni ? `(DNI: ${member.dni})` : ''}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </ScrollArea>
                            </div>
                          </PopoverContent>
                        </Popover>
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
                      <FormLabel>Descripción del Movimiento</FormLabel>
                      <FormControl><Input placeholder="Ej: Pago cuota de Juan Pérez, Compra de mancuernas" {...field} /></FormControl>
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
                      <FormControl><Input type="number" step="0.01" placeholder="Ej: 500.00" {...field} /></FormControl>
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
                          <FormLabel>Proveedor (Opcional)</FormLabel>
                          <FormControl><Input placeholder="Ej: Proveedor Equipos Fitness S.A." {...field} value={field.value || ''} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="invoiceNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Número de Factura (Opcional)</FormLabel>
                          <FormControl><Input placeholder="Ej: F-001-00012345" {...field} value={field.value || ''}/></FormControl>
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
                      <FormLabel>Notas Adicionales (Opcional)</FormLabel>
                      <FormControl><Textarea placeholder="Cualquier detalle relevante..." {...field} value={field.value || ''} rows={3} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </ScrollArea>
            <DialogFooter className="pt-4 mt-4 border-t">
               <DialogClose asChild><Button type="button" variant="outline">Cancelar</Button></DialogClose>
              <Button type="submit">{entry ? "Guardar Cambios" : "Añadir Movimiento"}</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
