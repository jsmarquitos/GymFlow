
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

const SPECIAL_PLAN_ID_IS_ADHERENTE = "__IS_ADHERENTE__";

const createMemberFormSchema = (allMembers: AdminMember[], currentMemberId?: string | null) => z.object({
  hierarchyId: z.string().nullable().optional(),
  name: z.string().min(3, "El nombre debe tener al menos 3 caracteres.").max(100),
  birthDate: z.string().optional().nullable().refine((val) => {
    if (!val || val.trim() === '') return true; 
    return /^\d{2}\/\d{2}\/\d{4}$/.test(val);
  }, {
    message: 'El formato de fecha debe ser DD/MM/AAAA.'
  }),
  dni: z.string({ required_error: "El DNI es requerido." })
        .regex(/^\d+$/, "El DNI solo debe contener números.")
        .length(8, "El DNI debe tener exactamente 8 dígitos."),
  phone: z.string().max(30, "El teléfono no puede exceder los 30 caracteres.").optional().or(z.literal('')),
  email: z.string().email("Formato de email inválido.").optional().or(z.literal('')),
  status: z.enum(["Activo", "Inactivo", "Suspendido"], {
    errorMap: () => ({ message: "Debe seleccionar un estado válido." }),
  }),
  subscriptionPlanId: z.string().nullable().optional(),
  joinDate: z.date({ required_error: "La fecha de ingreso es requerida." }),
  primaryMemberId: z.string().nullable().optional(),
  isStaff: z.boolean().optional(),
}).superRefine((data, ctx) => {
  const isAdherenteMode = data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE;
  if (isAdherenteMode && !data.primaryMemberId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Si el miembro es adherente, debe seleccionar un titular.", path: ["primaryMemberId"] });
  }
  if (!isAdherenteMode && data.primaryMemberId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Solo los miembros configurados como 'Adherente' pueden vincularse a un titular.", path: ["primaryMemberId"] });
  }
  if (!isAdherenteMode && !data.subscriptionPlanId) {
     ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Debe seleccionar un plan específico o configurar al miembro como adherente.", path: ["subscriptionPlanId"] });
  }
  if (data.dni) {
    const dniExists = allMembers.some((m) => m.dni === data.dni && m.id !== currentMemberId);
    if (dniExists) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Este DNI ya está registrado.", path: ["dni"] });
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
  const { settings, isLoading: isLoadingGymSettings } = useGymSettings(); 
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
      subscriptionPlanId: SPECIAL_PLAN_ID_IS_ADHERENTE,
      joinDate: new Date(),
      primaryMemberId: null,
      birthDate: null,
      isStaff: false,
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (member) {
        let formSubscriptionPlanId: string | null = member.subscriptionPlanId;
        if (member.primaryMemberId && !member.subscriptionPlanId) {
          formSubscriptionPlanId = SPECIAL_PLAN_ID_IS_ADHERENTE;
        } else if (!member.primaryMemberId && !member.subscriptionPlanId) {
           formSubscriptionPlanId = SPECIAL_PLAN_ID_IS_ADHERENTE;
        }
        form.reset({
          hierarchyId: member.hierarchyId || null,
          name: member.name,
          dni: member.dni || "",
          phone: member.phone || "",
          email: member.email || "", 
          status: member.status,
          subscriptionPlanId: formSubscriptionPlanId,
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

  const potentialPrimaryMembersList = useMemo(() => {
    if (isLoadingGymSettings || !settings || !availablePlans) return [];
    const maxDependentsAllowed = settings.maxFamilyDependents ?? 2;
    return allMembers
      .filter(pm => !member || pm.id !== member.id) 
      .map(pm => {
        const plan = availablePlans.find((p:any) => p.id === pm.subscriptionPlanId);
        const existingDependents = getDependentsOfMember(pm.id);
        const canAccept = plan?.isFamilyPlan && (existingDependents.length < maxDependentsAllowed);
        return {
          id: pm.id,
          name: pm.name,
          dni: pm.dni || "N/A",
          isDisabled: !canAccept,
          searchValue: `${pm.name} ${pm.dni || ""}`.toLowerCase()
        };
      });
  }, [allMembers, member, availablePlans, isLoadingGymSettings, settings, getDependentsOfMember]);

  const filteredPotentials = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return [];
    return potentialPrimaryMembersList.filter(p => p.searchValue.includes(query));
  }, [potentialPrimaryMembersList, searchQuery]);

  const handleSubmitCallback: SubmitHandler<MemberFormValues> = (data) => {
    const actualSubscriptionPlanId = (data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE) ? null : data.subscriptionPlanId;
    let birthDateForDb: string | null = null;
    if (data.birthDate) {
        try {
            const parsedDate = parse(data.birthDate, 'dd/MM/yyyy', new Date());
            if (isValid(parsedDate)) birthDateForDb = format(parsedDate, 'yyyy-MM-dd');
        } catch (e) {}
    }
    const submissionData: any = { 
      ...data, 
      birthDate: birthDateForDb, 
      joinDate: format(data.joinDate, "yyyy-MM-dd"),
      subscriptionPlanId: actualSubscriptionPlanId, 
      primaryMemberId: data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE ? data.primaryMemberId : null 
    };
    if (member) submissionData.id = member.id;
    onSubmit(submissionData);
    onOpenChange(false);
  };

  const selectedTitular = potentialPrimaryMembersList.find(pm => pm.id === form.watch("primaryMemberId"));

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[95vh] flex flex-col p-0">
        <DialogHeader className="p-6 pb-2">
          <DialogTitle className="text-2xl flex items-center gap-2">
            {member ? <User className="h-6 w-6 text-primary" /> : <Briefcase className="h-6 w-6 text-primary" />}
            {member ? "Editar Miembro" : "Añadir Miembro"}
          </DialogTitle>
          <DialogDescription>
            {member ? "Actualiza la información del perfil del miembro." : "Completa los datos para registrar un nuevo miembro en el sistema."}
          </DialogDescription>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitCallback)} className="flex-1 overflow-hidden flex flex-col">
            <ScrollArea className="flex-1 px-6">
              <div className="space-y-6 py-4">
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><User className="h-4 w-4" /> Nombre Completo</FormLabel>
                      <FormControl><Input placeholder="Ej: Juan Pérez" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="dni" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><IdCard className="h-4 w-4" /> DNI</FormLabel>
                      <FormControl><Input placeholder="Solo números (8 dígitos)" {...field} maxLength={8} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField control={form.control} name="email" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Mail className="h-4 w-4" /> Correo Electrónico</FormLabel>
                      <FormControl><Input type="email" placeholder="ejemplo@correo.com" {...field} value={field.value || ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="phone" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Phone className="h-4 w-4" /> Teléfono</FormLabel>
                      <FormControl><Input placeholder="Ej: +54 9 11 ..." {...field} value={field.value || ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField control={form.control} name="birthDate" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Cake className="h-4 w-4" /> Fecha de Nacimiento</FormLabel>
                      <FormControl><Input placeholder="DD/MM/AAAA" {...field} value={field.value || ''} /></FormControl>
                      <FormDescription>Formato DD/MM/AAAA</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="joinDate" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="flex items-center gap-2 mb-2"><CalendarIcon className="h-4 w-4" /> Fecha de Ingreso</FormLabel>
                      <Popover modal={true}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant="outline" className={cn("w-full pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>
                              {field.value ? format(field.value, "PPP", { locale: es }) : "Elegir fecha"}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start" onOpenAutoFocus={(e) => e.preventDefault()}>
                          <Calendar mode="single" selected={field.value} onSelect={field.onChange} disabled={(date) => date > new Date() || date < new Date("2000-01-01")} initialFocus />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField control={form.control} name="subscriptionPlanId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Plan de Membresía</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || SPECIAL_PLAN_ID_IS_ADHERENTE}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value={SPECIAL_PLAN_ID_IS_ADHERENTE}>Es Adherente (Familiar)</SelectItem>
                          {availablePlans.map((p) => (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="hierarchyId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Jerarquía / Rango</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || 'none'}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Seleccionar jerarquía" /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="none">Sin jerarquía específica</SelectItem>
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
                      <FormItem className="relative">
                        <FormLabel>Vincular a Miembro Titular</FormLabel>
                        <FormControl>
                          <div className="space-y-2">
                            {field.value ? (
                              <div className="flex items-center justify-between p-3 border rounded-md bg-primary/5 border-primary/20">
                                <div>
                                  <p className="font-bold">{selectedTitular?.name}</p>
                                  <p className="text-xs text-muted-foreground">DNI: {selectedTitular?.dni}</p>
                                </div>
                                <Button type="button" variant="ghost" size="sm" onClick={() => { field.onChange(null); setSearchQuery(""); }}>
                                  <X className="h-4 w-4 mr-1" /> Cambiar
                                </Button>
                              </div>
                            ) : (
                              <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                  placeholder="Escribe Nombre o DNI del titular..."
                                  className="pl-9"
                                  value={searchQuery}
                                  onChange={(e) => { setSearchQuery(e.target.value); setShowResults(true); }}
                                  onFocus={() => setShowResults(true)}
                                />
                                {showResults && searchQuery.length > 0 && (
                                  <Card className="absolute z-50 w-full mt-1 shadow-lg border-2 max-h-[200px] overflow-y-auto bg-background">
                                    <div className="p-1">
                                      {filteredPotentials.length > 0 ? (
                                        filteredPotentials.map(pm => (
                                          <button
                                            key={pm.id}
                                            type="button"
                                            disabled={pm.isDisabled}
                                            onPointerDown={(e) => {
                                              if (!pm.isDisabled) {
                                                e.preventDefault();
                                                field.onChange(pm.id);
                                                setShowResults(false);
                                                setSearchQuery("");
                                              }
                                            }}
                                            className={cn(
                                              "w-full text-left px-3 py-2 hover:bg-accent rounded-sm flex flex-col transition-colors border-b last:border-0",
                                              pm.isDisabled && "opacity-50 cursor-not-allowed grayscale"
                                            )}
                                          >
                                            <span className="font-semibold text-sm">{pm.name}</span>
                                            <span className="text-xs text-muted-foreground">DNI: {pm.dni} {pm.isDisabled && "(Sin cupo disponible)"}</span>
                                          </button>
                                        ))
                                      ) : (
                                        <div className="p-3 text-center text-xs text-muted-foreground">Sin resultados.</div>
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

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t">
                  <FormField control={form.control} name="status" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estado del Miembro</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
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
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm bg-muted/20">
                      <div className="space-y-0.5">
                        <FormLabel className="flex items-center gap-2"><Briefcase className="h-4 w-4 text-primary" /> ¿Es Personal (Staff)?</FormLabel>
                        <FormDescription className="text-[10px]">Habilita el marcado laboral en el kiosko.</FormDescription>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )} />
                </div>

              </div>
            </ScrollArea>
            
            <DialogFooter className="p-6 border-t bg-muted/10">
              <DialogClose asChild><Button variant="outline" type="button">Cancelar</Button></DialogClose>
              <Button type="submit">Guardar Cambios</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
