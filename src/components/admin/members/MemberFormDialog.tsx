"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { AdminMember, SubscriptionPlan, HierarchyLevel } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { useMembers } from "@/hooks/useMembers";
import { Search, X, CalendarIcon, Briefcase, User, Cake } from "lucide-react";
import { cn } from "@/lib/utils";
import { format, parseISO, parse, isValid } from "date-fns";
import { es } from "date-fns/locale";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Separator } from "@/components/ui/separator";

const SPECIAL_PLAN_ID_IS_ADHERENTE = "__IS_ADHERENTE__";

const createMemberFormSchema = (allMembers: AdminMember[], currentMemberId?: string | null) => z.object({
  hierarchyId: z.string().nullable().optional(),
  name: z.string().min(3, "Mínimo 3 caracteres.").max(100),
  birthDate: z.string().optional().nullable().refine((val) => {
    if (!val || val.trim() === '') return true; 
    return /^\d{2}\/\d{2}\/\d{4}$/.test(val);
  }, { message: 'DD/MM/AAAA requerido.' }),
  dni: z.string({ required_error: "DNI requerido." }).regex(/^\d+$/, "Solo números.").length(8, "8 dígitos."),
  phone: z.string().max(30).optional().or(z.literal('')),
  email: z.string().email("Email inválido.").optional().or(z.literal('')),
  status: z.enum(["Activo", "Inactivo", "Suspendido"]),
  subscriptionPlanId: z.string().nullable().optional(),
  joinDate: z.date({ required_error: "Requerida." }),
  primaryMemberId: z.string().nullable().optional(),
  isStaff: z.boolean().optional(),
}).superRefine((data, ctx) => {
  if (data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE && !data.primaryMemberId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Selecciona un titular.", path: ["primaryMemberId"] });
  }
  if (data.dni && allMembers.some(m => m.dni === data.dni && m.id !== currentMemberId)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "DNI duplicado.", path: ["dni"] });
  }
});

type MemberFormValues = z.infer<ReturnType<typeof createMemberFormSchema>>;

interface MemberFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  member: AdminMember | null;
  availablePlans: SubscriptionPlan[];
  availableHierarchies: HierarchyLevel[];
  onSubmit: (data: any) => void;
}

export function MemberFormDialog({ 
  isOpen, onOpenChange, member, availablePlans, availableHierarchies, onSubmit 
}: MemberFormDialogProps) {
  const { members: allMembers } = useMembers();
  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);

  const memberFormSchema = useMemo(() => createMemberFormSchema(allMembers, member?.id), [allMembers, member?.id]);

  const form = useForm<MemberFormValues>({
    resolver: zodResolver(memberFormSchema),
    defaultValues: { status: "Activo", joinDate: new Date(), isStaff: false, subscriptionPlanId: availablePlans[0]?.id || null },
  });

  useEffect(() => {
    if (isOpen) {
      if (member) {
        form.reset({
          hierarchyId: member.hierarchyId || null,
          name: member.name,
          dni: member.dni || "",
          phone: member.phone || "",
          email: member.email || "", 
          status: member.status,
          subscriptionPlanId: member.primaryMemberId ? SPECIAL_PLAN_ID_IS_ADHERENTE : (member.subscriptionPlanId || availablePlans[0]?.id || null),
          joinDate: member.joinDate ? parseISO(member.joinDate) : new Date(),
          primaryMemberId: member.primaryMemberId || null,
          birthDate: member.birthDate ? format(parseISO(member.birthDate), 'dd/MM/yyyy') : null,
          isStaff: member.isStaff || false,
        });
      } else {
        form.reset({ status: "Activo", joinDate: new Date(), isStaff: false, subscriptionPlanId: availablePlans[0]?.id || null });
      }
      setSearchQuery("");
      setShowResults(false);
    }
  }, [member, isOpen, form, availablePlans]);

  const filteredTitulares = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return [];
    return allMembers.filter(m => (m.name.toLowerCase().includes(q) || m.dni?.includes(q)) && m.id !== member?.id);
  }, [allMembers, searchQuery, member]);

  const handleSubmitCallback: SubmitHandler<MemberFormValues> = (data) => {
    onOpenChange(false);
    let birthDateDb: string | null = null;
    if (data.birthDate) {
        try {
            const parsed = parse(data.birthDate, 'dd/MM/yyyy', new Date());
            if (isValid(parsed)) birthDateDb = format(parsed, 'yyyy-MM-dd');
        } catch (e) {}
    }
    const finalData = { 
      ...data, 
      birthDate: birthDateDb, 
      joinDate: format(data.joinDate, "yyyy-MM-dd"),
      subscriptionPlanId: data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE ? null : data.subscriptionPlanId, 
      primaryMemberId: data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE ? data.primaryMemberId : null 
    };
    if (member) finalData.id = member.id;
    // Delay submission to allow Dialog closing animation and body lock release
    setTimeout(() => onSubmit(finalData), 150);
  };

  const selectedTitular = allMembers.find(p => p.id === form.watch("primaryMemberId"));

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[95vh] flex flex-col p-0 overflow-hidden shadow-2xl" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader className="p-6 pb-2 shrink-0">
          <DialogTitle className="text-2xl flex items-center gap-2">
            <User className="h-6 w-6 text-primary" />
            {member ? "Editar Miembro" : "Nuevo Miembro"}
          </DialogTitle>
          <DialogDescription>
            Completa la información del miembro. Todos los campos obligatorios están marcados.
          </DialogDescription>
        </DialogHeader>
        
        <Separator className="shrink-0" />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitCallback)} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <ScrollArea className="flex-1 w-full">
              <div className="p-6 space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem><FormLabel>Nombre Completo</FormLabel><FormControl><Input placeholder="Juan Pérez" className="h-11" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="dni" render={({ field }) => (
                    <FormItem><FormLabel>DNI (8 dígitos)</FormLabel><FormControl><Input placeholder="Solo números" maxLength={8} className="h-11" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="email" render={({ field }) => (
                    <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" className="h-11" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="phone" render={({ field }) => (
                    <FormItem><FormLabel>Teléfono</FormLabel><FormControl><Input placeholder="11..." className="h-11" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="birthDate" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center"><Cake className="mr-2 h-4 w-4" /> Fecha de Nacimiento</FormLabel>
                      <FormControl><Input placeholder="DD/MM/AAAA" className="h-11" {...field} value={field.value || ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="joinDate" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="mb-2">Fecha de Ingreso</FormLabel>
                      <Popover modal={false}>
                        <PopoverTrigger asChild>
                          <FormControl><Button variant="outline" className="w-full text-left font-normal h-11">{field.value ? format(field.value, "PPP", { locale: es }) : "Elegir"}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl>
                        </PopoverTrigger>
                        <PopoverContent align="start" onOpenAutoFocus={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
                          <Calendar mode="single" selected={field.value} onSelect={field.onChange} disabled={(date) => date > new Date()} initialFocus />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <Separator />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="subscriptionPlanId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Plan de Membresía</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || SPECIAL_PLAN_ID_IS_ADHERENTE} modal={false}>
                        <FormControl><SelectTrigger className="h-11"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value={SPECIAL_PLAN_ID_IS_ADHERENTE}>Adherente (Familiar)</SelectItem>
                          {availablePlans.map((p) => (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="hierarchyId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Jerarquía del Miembro</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || 'none'} modal={false}>
                        <FormControl><SelectTrigger className="h-11"><SelectValue placeholder="Sin jerarquía" /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="none">Ninguna</SelectItem>
                          {availableHierarchies.map((h) => (<SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                </div>

                {form.watch('subscriptionPlanId') === SPECIAL_PLAN_ID_IS_ADHERENTE && (
                  <div className="p-4 border-2 rounded-lg bg-primary/5 border-dashed border-primary/20">
                    <FormLabel className="text-primary font-bold">Vincular a Miembro Titular</FormLabel>
                    <div className="mt-2 space-y-2">
                      {selectedTitular ? (
                        <div className="flex items-center justify-between p-3 border rounded bg-background shadow-sm">
                          <span className="font-medium text-sm">{selectedTitular.name} (DNI: {selectedTitular.dni})</span>
                          <Button variant="ghost" size="sm" onClick={() => form.setValue('primaryMemberId', null)} className="text-destructive hover:bg-destructive/10"><X className="h-4 w-4" /></Button>
                        </div>
                      ) : (
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input placeholder="Buscar por nombre o DNI del titular..." className="pl-9 h-10" value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setShowResults(true); }} />
                          {showResults && searchQuery.length > 0 && (
                            <div className="absolute z-50 w-full mt-1 border rounded bg-background shadow-xl max-h-48 overflow-y-auto">
                              {filteredTitulares.map(p => (
                                <button key={p.id} type="button" className="w-full text-left px-4 py-2 hover:bg-accent text-sm border-b last:border-0" onPointerDown={(e) => { e.preventDefault(); form.setValue('primaryMemberId', p.id); setShowResults(false); }}>{p.name} - {p.dni}</button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="status" render={({ field }) => (
                    <FormItem><FormLabel>Estado de la Cuenta</FormLabel><Select onValueChange={field.onChange} value={field.value} modal={false}><FormControl><SelectTrigger className="h-11"><SelectValue /></SelectTrigger></FormControl><SelectContent><SelectItem value="Activo">Activo</SelectItem><SelectItem value="Inactivo">Inactivo</SelectItem><SelectItem value="Suspendido">Suspendido</SelectItem></SelectContent></Select></FormItem>
                  )} />
                  <FormField control={form.control} name="isStaff" render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4 shadow-sm bg-accent/5">
                      <div className="space-y-0.5">
                        <FormLabel className="flex items-center"><Briefcase className="mr-2 h-4 w-4 text-primary" /> Es Staff (Personal)</FormLabel>
                        <FormDescription>Habilita registro de asistencia laboral.</FormDescription>
                      </div>
                      <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} className="scale-110" /></FormControl>
                    </FormItem>
                  )} />
                </div>
              </div>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>
            
            <Separator className="shrink-0" />
            
            <DialogFooter className="p-6 shrink-0 bg-background/95 backdrop-blur-sm">
              <div className="flex justify-end gap-3 w-full">
                <DialogClose asChild><Button variant="ghost" className="h-11 px-8">Cancelar</Button></DialogClose>
                <Button type="submit" className="h-11 px-10 font-bold bg-primary text-primary-foreground hover:bg-primary/90">Guardar Miembro</Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}