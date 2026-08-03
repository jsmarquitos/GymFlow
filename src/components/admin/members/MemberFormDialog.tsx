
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

  // Asegurar que el scroll del body se recupere al cerrar
  useEffect(() => {
    if (!isOpen) {
      const timer = setTimeout(() => {
        document.body.style.pointerEvents = 'auto';
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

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
          status: "Activo", joinDate: new Date(), isStaff: false, 
          subscriptionPlanId: availablePlans[0]?.id || null,
          name: "", dni: "", email: "", phone: "", birthDate: "", primaryMemberId: null
        });
      }
      setSearchQuery("");
      setShowResults(false);
    }
  }, [member, isOpen, form, availablePlans]);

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
    setTimeout(() => {
      document.body.style.pointerEvents = 'auto';
      onSubmit(finalData);
    }, 150);
  };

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
                  <FormField control={form.control} name="status" render={({ field }) => (
                    <FormItem><FormLabel>Estado del Miembro</FormLabel><Select onValueChange={field.onChange} value={field.value} modal={false}><FormControl><SelectTrigger className="h-11"><SelectValue /></SelectTrigger></FormControl><SelectContent className="z-[1002]"><SelectItem value="Activo">Activo</SelectItem><SelectItem value="Inactivo">Inactivo</SelectItem><SelectItem value="Suspendido">Suspendido</SelectItem></SelectContent></Select><FormMessage /></FormItem>
                  )} />
                </div>

                {form.watch("subscriptionPlanId") === SPECIAL_PLAN_ID_IS_ADHERENTE && (
                  <FormField control={form.control} name="primaryMemberId" render={({ field }) => {
                    const selectedMember = field.value ? allMembers.find(m => m.id === field.value) : null;
                    const results = searchQuery.trim().length >= 2
                      ? allMembers
                          .filter(m => m.id !== member?.id && !m.primaryMemberId &&
                            (m.name.toLowerCase().includes(searchQuery.toLowerCase()) || m.dni?.includes(searchQuery)))
                          .slice(0, 5)
                      : [];
                    return (
                      <FormItem className="relative">
                        <FormLabel>Titular Vinculado</FormLabel>
                        {selectedMember ? (
                          <div className="flex items-center justify-between h-11 px-3 border rounded-md bg-muted/50">
                            <span className="text-sm">{selectedMember.name} — DNI {selectedMember.dni}</span>
                            <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => { field.onChange(null); setSearchQuery(""); }}>
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <>
                            <FormControl>
                              <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                  className="h-11 pl-9"
                                  placeholder="Buscar por nombre o DNI..."
                                  value={searchQuery}
                                  onChange={(e) => { setSearchQuery(e.target.value); setShowResults(true); }}
                                  onFocus={() => setShowResults(true)}
                                />
                              </div>
                            </FormControl>
                            {showResults && results.length > 0 && (
                              <div className="absolute z-[1002] top-full mt-1 w-full rounded-md border bg-popover shadow-md max-h-48 overflow-auto">
                                {results.map(m => (
                                  <button
                                    key={m.id}
                                    type="button"
                                    className="w-full text-left px-3 py-2 text-sm hover:bg-muted"
                                    onClick={() => { field.onChange(m.id); setSearchQuery(""); setShowResults(false); }}
                                  >
                                    {m.name} — DNI {m.dni}
                                  </button>
                                ))}
                              </div>
                            )}
                          </>
                        )}
                        <FormMessage />
                      </FormItem>
                    );
                  }} />
                )}

                <Separator />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="hierarchyId" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center"><Briefcase className="mr-2 h-4 w-4" /> Jerarquía</FormLabel>
                      <Select onValueChange={(v) => field.onChange(v === "__NONE__" ? null : v)} value={field.value || "__NONE__"} modal={false}>
                        <FormControl><SelectTrigger className="h-11"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent className="z-[1002]">
                          <SelectItem value="__NONE__">Sin jerarquía</SelectItem>
                          {availableHierarchies.map((h) => (<SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="isStaff" render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border h-11 px-4">
                      <FormLabel className="!mt-0">Es personal (recepción)</FormLabel>
                      <FormControl><Switch checked={!!field.value} onCheckedChange={field.onChange} /></FormControl>
                    </FormItem>
                  )} />
                </div>
                <ScrollBar orientation="vertical" />
                <ScrollBar orientation="horizontal" />
              </div>
            </ScrollArea>
            <Separator className="shrink-0" />
            <DialogFooter className="p-6 shrink-0 bg-background">
              <DialogClose asChild><Button variant="ghost" className="px-6 h-11">Cancelar</Button></DialogClose>
              <Button type="submit" className="px-10 h-11 font-bold">Guardar Miembro</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
