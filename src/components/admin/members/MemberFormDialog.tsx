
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
  }, { message: 'Formato DD/MM/AAAA requerido.' }),
  dni: z.string({ required_error: "DNI requerido." }).regex(/^\d+$/, "Solo números.").length(8, "8 dígitos exactos."),
  phone: z.string().max(30).optional().or(z.literal('')),
  email: z.string().email("Email inválido.").optional().or(z.literal('')),
  status: z.enum(["Activo", "Inactivo", "Suspendido"]),
  subscriptionPlanId: z.string().nullable().optional(),
  joinDate: z.date({ required_error: "Requerida." }),
  primaryMemberId: z.string().nullable().optional(),
  isStaff: z.boolean().optional(),
}).superRefine((data, ctx) => {
  if (data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE && !data.primaryMemberId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Debes vincular a un titular.", path: ["primaryMemberId"] });
  }
  if (data.dni && allMembers.some(m => m.dni === data.dni && m.id !== currentMemberId)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Este DNI ya está registrado.", path: ["dni"] });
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
  const [isJoinDateOpen, setIsJoinDateOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      console.log("[MemberFormDialog] Closing, cleaning pointer events...");
      const timer = setTimeout(() => {
        document.body.style.pointerEvents = 'auto';
      }, 300);
      return () => clearTimeout(timer);
    } else {
      console.log("[MemberFormDialog] Opened for member:", member?.name || "New");
    }
  }, [isOpen, member]);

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
        form.reset({ 
          status: "Activo", 
          joinDate: new Date(), 
          isStaff: false, 
          subscriptionPlanId: availablePlans[0]?.id || null,
          name: "",
          dni: "",
          email: "",
          phone: "",
          birthDate: "",
          primaryMemberId: null
        });
      }
      setSearchQuery("");
      setShowResults(false);
    }
  }, [member, isOpen, form, availablePlans]);

  const filteredTitulares = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return [];
    return allMembers.filter(m => (m.name.toLowerCase().includes(q) || m.dni?.includes(q)) && m.id !== member?.id).slice(0, 10);
  }, [allMembers, searchQuery, member]);

  const handleSubmitCallback: SubmitHandler<MemberFormValues> = (data) => {
    console.log("[MemberFormDialog] Submitting member data...");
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
    
    setTimeout(() => {
      document.body.style.pointerEvents = 'auto';
      onSubmit(finalData);
    }, 150);
  };

  const selectedTitular = allMembers.find(p => p.id === form.watch("primaryMemberId"));

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl h-[90vh] flex flex-col p-0 overflow-hidden shadow-2xl border-2">
        <DialogHeader className="p-6 pb-2 shrink-0">
          <DialogTitle className="text-2xl flex items-center gap-2">
            <User className="h-6 w-6 text-primary" />
            {member ? "Editar Miembro" : "Registrar Nuevo Miembro"}
          </DialogTitle>
          <DialogDescription>
            Completa los datos del perfil. El DNI será su acceso en el kiosko.
          </DialogDescription>
        </DialogHeader>
        
        <Separator className="shrink-0" />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitCallback)} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <ScrollArea className="flex-1 w-full" type="always">
              <div className="p-6 space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem><FormLabel>Nombre Completo</FormLabel><FormControl><Input placeholder="Juan Pérez" {...field} className="h-11" /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="dni" render={({ field }) => (
                    <FormItem><FormLabel>DNI (8 dígitos)</FormLabel><FormControl><Input placeholder="Solo números" maxLength={8} {...field} className="h-11" /></FormControl><FormMessage /></FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="email" render={({ field }) => (
                    <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" {...field} value={field.value || ''} className="h-11" /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="phone" render={({ field }) => (
                    <FormItem><FormLabel>Teléfono</FormLabel><FormControl><Input placeholder="11..." {...field} value={field.value || ''} className="h-11" /></FormControl><FormMessage /></FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="birthDate" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center"><Cake className="mr-2 h-4 w-4" /> Fecha de Nacimiento</FormLabel>
                      <FormControl><Input placeholder="DD/MM/AAAA" {...field} value={field.value || ''} className="h-11" /></FormControl>
                      <FormDescription>Formato día/mes/año.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="joinDate" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="mb-2">Fecha de Ingreso</FormLabel>
                      <Popover open={isJoinDateOpen} onOpenChange={setIsJoinDateOpen} modal={false}>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full h-11 text-left font-normal justify-between">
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
                              setIsJoinDateOpen(false);
                            }} 
                            disabled={(date) => date > new Date()} 
                            initialFocus 
                          />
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
                        <SelectContent className="z-[1002]">
                          <SelectItem value={SPECIAL_PLAN_ID_IS_ADHERENTE}>Adherente (Familiar)</SelectItem>
                          {availablePlans.map((p) => (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="hierarchyId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Jerarquía</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || 'none'} modal={false}>
                        <FormControl><SelectTrigger className="h-11"><SelectValue placeholder="Sin jerarquía" /></SelectTrigger></FormControl>
                        <SelectContent className="z-[1002]">
                          <SelectItem value="none">Ninguna</SelectItem>
                          {availableHierarchies.map((h) => (<SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                {form.watch('subscriptionPlanId') === SPECIAL_PLAN_ID_IS_ADHERENTE && (
                  <div className="p-4 border-2 border-dashed rounded-lg bg-accent/5 space-y-4">
                    <FormLabel className="text-primary font-bold">Vincular a Miembro Titular</FormLabel>
                    {selectedTitular ? (
                      <div className="flex items-center justify-between p-3 border-2 border-primary rounded-md bg-background shadow-sm">
                        <div>
                          <p className="font-bold">{selectedTitular.name}</p>
                          <p className="text-xs text-muted-foreground">DNI: {selectedTitular.dni}</p>
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => form.setValue('primaryMemberId', null)} className="text-destructive"><X className="h-5 w-5" /></Button>
                      </div>
                    ) : (
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="Escribe nombre o DNI del titular..." className="pl-10 h-11" value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setShowResults(true); }} />
                        {showResults && searchQuery.length > 0 && (
                          <div className="absolute z-[1003] w-full mt-1 border rounded bg-background shadow-2xl max-h-48 overflow-y-auto">
                            {filteredTitulares.map(p => (
                              <button key={p.id} type="button" className="w-full text-left px-4 py-3 hover:bg-primary/10 text-sm border-b last:border-0" onPointerDown={(e) => { e.preventDefault(); form.setValue('primaryMemberId', p.id); setShowResults(false); }}>
                                <span className="font-semibold">{p.name}</span> - {p.dni}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    <FormMessage />
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="status" render={({ field }) => (
                    <FormItem><FormLabel>Estado del Miembro</FormLabel><Select onValueChange={field.onChange} value={field.value} modal={false}><FormControl><SelectTrigger className="h-11"><SelectValue /></SelectTrigger></FormControl><SelectContent className="z-[1002]"><SelectItem value="Activo">Activo</SelectItem><SelectItem value="Inactivo">Inactivo</SelectItem><SelectItem value="Suspendido">Suspendido</SelectItem></SelectContent></Select><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="isStaff" render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4 shadow-sm bg-accent/5">
                      <div className="space-y-0.5">
                        <FormLabel className="flex items-center text-base"><Briefcase className="mr-2 h-4 w-4 text-primary" /> Personal (Staff)</FormLabel>
                        <FormDescription>Habilita el marcado de entrada/salida.</FormDescription>
                      </div>
                      <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} className="scale-110" /></FormControl>
                    </FormItem>
                  )} />
                </div>
                <ScrollBar orientation="vertical" />
                <ScrollBar orientation="horizontal" />
              </div>
            </ScrollArea>
            
            <Separator className="shrink-0" />
            
            <DialogFooter className="p-6 shrink-0 bg-background flex flex-col sm:flex-row gap-3">
              <DialogClose asChild><Button variant="ghost" className="px-6 h-11">Cancelar</Button></DialogClose>
              <Button type="submit" className="px-10 h-11 font-bold text-lg">Guardar Miembro</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
