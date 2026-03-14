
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMembers } from "@/hooks/useMembers";
import { Check, Search, X, CalendarIcon, Briefcase, User, Phone, Mail, IdCard, Cake } from "lucide-react";
import { cn } from "@/lib/utils";
import { format, parseISO, parse, isValid } from "date-fns";
import { es } from "date-fns/locale";
import { useGymSettings } from "@/hooks/useGymSettings";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Separator } from "@/components/ui/separator";

const SPECIAL_PLAN_ID_IS_ADHERENTE = "__IS_ADHERENTE__";

const createMemberFormSchema = (allMembers: AdminMember[], currentMemberId?: string | null) => z.object({
  hierarchyId: z.string().nullable().optional(),
  name: z.string().min(3, "El nombre debe tener al menos 3 caracteres.").max(100),
  birthDate: z.string().optional().nullable().refine((val) => {
    if (!val || val.trim() === '') return true; 
    return /^\d{2}\/\d{2}\/\d{4}$/.test(val);
  }, {
    message: 'Formato DD/MM/AAAA requerido.'
  }),
  dni: z.string({ required_error: "DNI requerido." })
        .regex(/^\d+$/, "Solo números.")
        .length(8, "8 dígitos requeridos."),
  phone: z.string().max(30).optional().or(z.literal('')),
  email: z.string().email("Email inválido.").optional().or(z.literal('')),
  status: z.enum(["Activo", "Inactivo", "Suspendido"]),
  subscriptionPlanId: z.string().nullable().optional(),
  joinDate: z.date({ required_error: "Fecha requerida." }),
  primaryMemberId: z.string().nullable().optional(),
  isStaff: z.boolean().optional(),
}).superRefine((data, ctx) => {
  const isAdherenteMode = data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE;
  if (isAdherenteMode && !data.primaryMemberId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Selecciona un titular.", path: ["primaryMemberId"] });
  }
  if (!isAdherenteMode && !data.subscriptionPlanId) {
     ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Selecciona un plan.", path: ["subscriptionPlanId"] });
  }
  if (data.dni) {
    const dniExists = allMembers.some((m) => m.dni === data.dni && m.id !== currentMemberId);
    if (dniExists) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "DNI duplicado.", path: ["dni"] });
    }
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
  isOpen, 
  onOpenChange, 
  member, 
  availablePlans, 
  availableHierarchies, 
  onSubmit 
}: MemberFormDialogProps) {
  const { members: allMembers, getDependentsOfMember } = useMembers();
  const { settings } = useGymSettings(); 
  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);

  const memberFormSchema = useMemo(() => createMemberFormSchema(allMembers, member?.id), [allMembers, member?.id]);

  const form = useForm<MemberFormValues>({
    resolver: zodResolver(memberFormSchema),
    defaultValues: {
      hierarchyId: null,
      name: "",
      dni: "",
      phone: "",
      email: "",
      status: "Activo",
      subscriptionPlanId: availablePlans[0]?.id || null,
      joinDate: new Date(),
      primaryMemberId: null,
      birthDate: null,
      isStaff: false,
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (member) {
        let formPlan = member.subscriptionPlanId;
        if (member.primaryMemberId && !member.subscriptionPlanId) formPlan = SPECIAL_PLAN_ID_IS_ADHERENTE;
        
        form.reset({
          hierarchyId: member.hierarchyId || null,
          name: member.name,
          dni: member.dni || "",
          phone: member.phone || "",
          email: member.email || "", 
          status: member.status,
          subscriptionPlanId: formPlan,
          joinDate: member.joinDate ? parseISO(member.joinDate) : new Date(),
          primaryMemberId: member.primaryMemberId || null,
          birthDate: member.birthDate ? format(parseISO(member.birthDate), 'dd/MM/yyyy') : null,
          isStaff: member.isStaff || false,
        });
      } else {
        form.reset({ 
          hierarchyId: null, 
          name: "", 
          dni: "", 
          phone: "", 
          email: "", 
          status: "Activo", 
          subscriptionPlanId: availablePlans[0]?.id || null, 
          joinDate: new Date(), 
          primaryMemberId: null, 
          birthDate: null, 
          isStaff: false 
        });
      }
      setSearchQuery("");
      setShowResults(false);
    }
  }, [member, isOpen, form, availablePlans]);

  const potentialTitulares = useMemo(() => {
    if (!settings || !availablePlans) return [];
    const maxDependents = settings.maxFamilyDependents ?? 2;
    return allMembers
      .filter(pm => !member || pm.id !== member.id) 
      .map(pm => {
        const plan = availablePlans.find(p => p.id === pm.subscriptionPlanId);
        const dependents = getDependentsOfMember(pm.id);
        const canAccept = plan?.isFamilyPlan && (dependents.length < maxDependents);
        return { id: pm.id, name: pm.name, dni: pm.dni || "N/A", isDisabled: !canAccept };
      });
  }, [allMembers, member, availablePlans, settings, getDependentsOfMember]);

  const filteredTitulares = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return [];
    return potentialTitulares.filter(p => p.name.toLowerCase().includes(q) || p.dni.includes(q));
  }, [potentialTitulares, searchQuery]);

  const handleSubmitCallback: SubmitHandler<MemberFormValues> = (data) => {
    const planId = data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE ? null : data.subscriptionPlanId;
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
      subscriptionPlanId: planId, 
      primaryMemberId: data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE ? data.primaryMemberId : null 
    };
    if (member) finalData.id = member.id;
    onSubmit(finalData);
    onOpenChange(false);
  };

  const selectedTitular = potentialTitulares.find(p => p.id === form.watch("primaryMemberId"));

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2 shrink-0">
          <DialogTitle className="text-2xl flex items-center gap-2">
            <User className="h-6 w-6 text-primary" />
            {member ? "Editar Perfil de Miembro" : "Registrar Nuevo Miembro"}
          </DialogTitle>
          <DialogDescription>Gestiona la información personal y de membresía.</DialogDescription>
        </DialogHeader>
        
        <Separator className="shrink-0" />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitCallback)} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <ScrollArea className="flex-1 w-full">
              <div className="p-6 space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><User className="h-4 w-4" /> Nombre Completo</FormLabel>
                      <FormControl><Input placeholder="Ej: Juan Pérez" className="h-11" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="dni" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><IdCard className="h-4 w-4" /> DNI (8 dígitos)</FormLabel>
                      <FormControl><Input placeholder="Solo números" className="h-11 font-mono" {...field} maxLength={8} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="email" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Mail className="h-4 w-4" /> Correo Electrónico</FormLabel>
                      <FormControl><Input type="email" placeholder="usuario@mail.com" className="h-11" {...field} value={field.value || ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="phone" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Phone className="h-4 w-4" /> Teléfono / WhatsApp</FormLabel>
                      <FormControl><Input placeholder="Ej: 11 1234 5678" className="h-11 font-mono" {...field} value={field.value || ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="birthDate" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Cake className="h-4 w-4" /> Fecha de Nacimiento</FormLabel>
                      <FormControl><Input placeholder="DD/MM/AAAA" className="h-11 font-mono" {...field} value={field.value || ''} /></FormControl>
                      <FormDescription className="text-xs">Requerido para el saludo de cumpleaños en el acceso.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="joinDate" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="mb-2 flex items-center gap-2"><CalendarIcon className="h-4 w-4" /> Fecha de Ingreso</FormLabel>
                      <Popover modal={true}>
                        <PopoverTrigger asChild>
                          <FormControl><Button variant="outline" className={cn("w-full h-11 pl-3 text-left font-normal border-2", !field.value && "text-muted-foreground")}>{field.value ? format(field.value, "PPP", { locale: es }) : "Elegir fecha"}<CalendarIcon className="ml-auto h-5 w-5 opacity-50" /></Button></FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start" onOpenAutoFocus={(e) => e.preventDefault()}>
                          <Calendar mode="single" selected={field.value} onSelect={field.onChange} disabled={(date) => date > new Date() || date < new Date("2000-01-01")} initialFocus />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <Separator />

                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                    <Briefcase className="h-4 w-4" /> Membresía y Roles
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField control={form.control} name="subscriptionPlanId" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Plan de Suscripción</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || SPECIAL_PLAN_ID_IS_ADHERENTE}>
                          <FormControl><SelectTrigger className="h-11 border-2"><SelectValue /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value={SPECIAL_PLAN_ID_IS_ADHERENTE}>Familiar (Adherente)</SelectItem>
                            {availablePlans.map((p) => (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="hierarchyId" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nivel de Jerarquía</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || 'none'}>
                          <FormControl><SelectTrigger className="h-11 border-2"><SelectValue placeholder="Sin jerarquía" /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="none">Ninguna</SelectItem>
                            {availableHierarchies.map((h) => (<SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  {form.watch('subscriptionPlanId') === SPECIAL_PLAN_ID_IS_ADHERENTE && (
                    <FormField
                      control={form.control}
                      name="primaryMemberId"
                      render={({ field }) => (
                        <FormItem className="relative border-2 border-primary/20 p-5 rounded-xl bg-primary/5">
                          <FormLabel className="text-primary font-bold">Vincular a Titular Responsable</FormLabel>
                          <FormControl>
                            <div className="space-y-3">
                              {field.value ? (
                                <div className="flex items-center justify-between p-3 border rounded-lg bg-background shadow-sm">
                                  <div className="flex items-center gap-3">
                                    <div className="bg-primary/10 p-2 rounded-full"><User className="h-5 w-5 text-primary" /></div>
                                    <div>
                                      <p className="font-bold text-base">{selectedTitular?.name}</p>
                                      <p className="text-xs text-muted-foreground font-mono">DNI: {selectedTitular?.dni}</p>
                                    </div>
                                  </div>
                                  <Button type="button" variant="ghost" size="sm" onClick={() => field.onChange(null)} className="text-destructive"><X className="h-4 w-4 mr-1" /> Quitar</Button>
                                </div>
                              ) : (
                                <div className="relative">
                                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                                  <Input placeholder="Buscar titular por nombre o DNI..." className="pl-10 h-12 text-lg border-2 bg-background" value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setShowResults(true); }} onFocus={() => setShowResults(true)} />
                                  {showResults && searchQuery.length > 0 && (
                                    <Card className="absolute z-[100] w-full mt-1 shadow-2xl border-2 overflow-hidden bg-background">
                                      <ScrollArea className="max-h-[200px]">
                                        {filteredTitulares.length > 0 ? (
                                          <div className="p-1">
                                            {filteredTitulares.map(p => (
                                              <button key={p.id} type="button" disabled={p.isDisabled} onPointerDown={(e) => { if (!p.isDisabled) { e.preventDefault(); field.onChange(p.id); setShowResults(false); setSearchQuery(""); }}} className={cn("w-full text-left px-4 py-3 text-sm hover:bg-accent border-b last:border-0 transition-colors flex justify-between items-center", p.isDisabled && "opacity-50 grayscale bg-muted/20")}>
                                                <div>
                                                  <span className="font-bold block">{p.name}</span>
                                                  <span className="text-xs text-muted-foreground font-mono">DNI: {p.dni}</span>
                                                </div>
                                                {p.isDisabled && <span className="text-[10px] bg-destructive/10 text-destructive px-2 py-0.5 rounded-full font-bold">Sin cupo</span>}
                                              </button>
                                            ))}
                                          </div>
                                        ) : (
                                          <div className="p-6 text-center text-muted-foreground italic">No se encontraron titulares disponibles</div>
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
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                  <FormField control={form.control} name="status" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estado del Miembro</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger className="h-11 border-2"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="Activo">Activo</SelectItem>
                          <SelectItem value="Inactivo">Inactivo</SelectItem>
                          <SelectItem value="Suspendido">Suspendido</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="isStaff" render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-xl border-2 p-4 shadow-sm bg-accent/5">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base font-bold">¿Es Personal (Staff)?</FormLabel>
                        <FormDescription className="text-xs">Habilita el marcado laboral de entrada/salida.</FormDescription>
                      </div>
                      <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} className="scale-125" /></FormControl>
                    </FormItem>
                  )} />
                </div>
              </div>
            </ScrollArea>
            
            <Separator className="shrink-0" />

            <DialogFooter className="p-6 bg-background shrink-0">
              <div className="flex justify-end gap-3 w-full">
                <DialogClose asChild><Button variant="ghost" type="button" className="h-11 px-6">Cancelar</Button></DialogClose>
                <Button type="submit" className="h-11 px-10 font-bold text-lg shadow-lg">
                  {member ? "Guardar Cambios" : "Crear Miembro"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
