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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { format, parseISO, parse, isValid } from "date-fns";
import { useGymSettings } from "@/hooks/useGymSettings";
import { Checkbox } from "@/components/ui/checkbox";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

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
  joinDate: z.string().optional(),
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

export function MemberFormDialog({ isOpen, onOpenChange, member, availablePlans, availableHierarchies, onSubmit }: any) {
  const defaultJoinDate = useMemo(() => new Date().toISOString().split('T')[0], []);
  const { members: allMembers, getDependentsOfMember } = useMembers();
  const { settings, isLoading: isLoadingGymSettings } = useGymSettings(); 
  const [primaryMemberPopoverOpen, setPrimaryMemberPopoverOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");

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
      joinDate: defaultJoinDate,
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
          joinDate: member.joinDate,
          primaryMemberId: member.primaryMemberId || null,
          birthDate: member.birthDate ? format(parseISO(member.birthDate), 'dd/MM/yyyy') : null,
          isStaff: member.isStaff || false,
        });
      } else {
        form.reset({ hierarchyId: null, name: "", dni: "", phone: "", email: "", status: "Activo", subscriptionPlanId: SPECIAL_PLAN_ID_IS_ADHERENTE, joinDate: defaultJoinDate, primaryMemberId: null, birthDate: null, isStaff: false });
      }
      setMemberSearch("");
    }
  }, [member, isOpen, form, defaultJoinDate]);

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
          label: `${pm.name} (DNI: ${pm.dni || "N/A"})`,
          isDisabled: !canAccept,
          searchValue: `${pm.name} ${pm.dni || ""}`.toLowerCase()
        };
      });
  }, [allMembers, member, availablePlans, isLoadingGymSettings, settings, getDependentsOfMember]);

  const filteredPotentials = useMemo(() => {
    const search = memberSearch.toLowerCase().trim();
    if (!search) return potentialPrimaryMembersList;
    return potentialPrimaryMembersList.filter(p => p.searchValue.includes(search));
  }, [potentialPrimaryMembersList, memberSearch]);

  const handleSelectTitular = (memberId: string) => {
    form.setValue("primaryMemberId", memberId, { shouldValidate: true });
    setPrimaryMemberPopoverOpen(false);
    setMemberSearch("");
  };

  const handleSubmitCallback: SubmitHandler<MemberFormValues> = (data) => {
    const actualSubscriptionPlanId = (data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE) ? null : data.subscriptionPlanId;
    let birthDateForDb: string | null = null;
    if (data.birthDate) {
        try {
            const parsedDate = parse(data.birthDate, 'dd/MM/yyyy', new Date());
            if (isValid(parsedDate)) birthDateForDb = format(parsedDate, 'yyyy-MM-dd');
        } catch (e) {}
    }
    const submissionData: any = { ...data, birthDate: birthDateForDb, subscriptionPlanId: actualSubscriptionPlanId, primaryMemberId: data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE ? data.primaryMemberId : null };
    if (member) submissionData.id = member.id;
    onSubmit(submissionData);
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh]">
        <DialogHeader><DialogTitle>{member ? "Editar Miembro" : "Añadir Miembro"}</DialogTitle></DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitCallback)} className="space-y-4 py-2">
            <ScrollArea className="h-[calc(80vh-100px)] pr-4">
              <div className="space-y-4 p-1">
                <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>Nombre</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="dni" render={({ field }) => (<FormItem><FormLabel>DNI</FormLabel><FormControl><Input {...field} maxLength={8} /></FormControl><FormMessage /></FormItem>)} />
                
                {form.watch('subscriptionPlanId') === SPECIAL_PLAN_ID_IS_ADHERENTE && (
                  <FormField
                    control={form.control}
                    name="primaryMemberId"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Titular</FormLabel>
                        <Popover open={primaryMemberPopoverOpen} onOpenChange={setPrimaryMemberPopoverOpen}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                role="combobox"
                                className={cn(
                                  "w-full justify-between h-11 px-3 text-left font-normal border-2",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {field.value
                                  ? (potentialPrimaryMembersList.find((pm) => pm.id === field.value)?.name || "Titular seleccionado")
                                  : "Buscar titular..."}
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent 
                            className="w-[--radix-popover-trigger-width] p-0" 
                            align="start" 
                            onOpenAutoFocus={(e) => e.preventDefault()}
                          >
                            <Command shouldFilter={false}>
                              <CommandInput 
                                placeholder="Escribe Nombre o DNI..." 
                                value={memberSearch}
                                onValueChange={setMemberSearch}
                              />
                              <CommandList className="max-h-[250px]">
                                {filteredPotentials.length === 0 ? (
                                  <CommandEmpty>Sin resultados.</CommandEmpty>
                                ) : (
                                  <CommandGroup>
                                    {filteredPotentials.map(pmItem => (
                                      <CommandItem
                                        key={pmItem.id}
                                        value={pmItem.id}
                                        onPointerDown={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          handleSelectTitular(pmItem.id);
                                        }}
                                        disabled={pmItem.isDisabled}
                                        className="cursor-pointer py-3"
                                      >
                                        <Check className={cn("mr-2 h-4 w-4", pmItem.id === field.value ? "opacity-100" : "opacity-0")}/>
                                        {pmItem.label}
                                      </CommandItem>
                                    ))}
                                  </CommandGroup>
                                )}
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
                <FormField control={form.control} name="subscriptionPlanId" render={({ field }) => (<FormItem><FormLabel>Plan</FormLabel><Select onValueChange={field.onChange} value={field.value || SPECIAL_PLAN_ID_IS_ADHERENTE}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent><SelectItem value={SPECIAL_PLAN_ID_IS_ADHERENTE}>Es Adherente</SelectItem>{availablePlans.map((p:any) => (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}</SelectContent></Select><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="status" render={({ field }) => (<FormItem><FormLabel>Estado</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent><SelectItem value="Activo">Activo</SelectItem><SelectItem value="Inactivo">Inactivo</SelectItem><SelectItem value="Suspendido">Suspendido</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
              </div>
            </ScrollArea>
            <DialogFooter><DialogClose asChild><Button variant="outline">Cancelar</Button></DialogClose><Button type="submit">Guardar</Button></DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}