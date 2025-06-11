
"use client";

import React, { useEffect, useMemo, useState } 
  from "react";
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
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from "@/components/ui/command";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

const memberFormSchema = z.object({
  hierarchyId: z.string({ required_error: "La jerarquía es requerida." })
               .min(1, "La jerarquía es requerida."),
  name: z.string().min(3, "El nombre debe tener al menos 3 caracteres.").max(100),
  dni: z.string({ required_error: "El DNI es requerido." })
        .min(1, "El DNI es requerido.")
        .regex(/^\d+$/, "El DNI solo debe contener números.")
        .max(20, "El DNI no puede exceder los 20 caracteres."),
  email: z.string().email("Formato de email inválido."),
  status: z.enum(["Activo", "Inactivo", "Suspendido"], {
    errorMap: () => ({ message: "Debe seleccionar un estado válido." }),
  }),
  subscriptionPlanId: z.string().nullable().optional(), 
  joinDate: z.string().optional(), 
  primaryMemberId: z.string().nullable().optional(), 
});

type MemberFormValues = z.infer<typeof memberFormSchema>;

interface MemberFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  member: AdminMember | null;
  availablePlans: SubscriptionPlan[]; 
  availableHierarchies: HierarchyLevel[]; 
  onSubmit: (data: Omit<AdminMember, 'id'> | AdminMember) => void; 
}

export function MemberFormDialog({ 
  isOpen, 
  onOpenChange, 
  member, 
  availablePlans, 
  availableHierarchies, 
  onSubmit 
}: MemberFormDialogProps) {
  const defaultJoinDate = useMemo(() => new Date().toISOString().split('T')[0], []);
  const { members: allMembers } = useMembers(); 
  const [primaryMemberPopoverOpen, setPrimaryMemberPopoverOpen] = useState(false);

  const form = useForm<MemberFormValues>({
    resolver: zodResolver(memberFormSchema),
    defaultValues: {
      hierarchyId: "",
      name: "",
      dni: "",
      email: "",
      status: "Activo",
      subscriptionPlanId: null,
      joinDate: defaultJoinDate,
      primaryMemberId: null,
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (member) {
        form.reset({
          hierarchyId: member.hierarchyId || "",
          name: member.name,
          dni: member.dni || "",
          email: member.email,
          status: member.status,
          subscriptionPlanId: member.subscriptionPlanId,
          joinDate: member.joinDate,
          primaryMemberId: member.primaryMemberId || null,
        });
      } else {
        form.reset({ 
          hierarchyId: "",
          name: "",
          dni: "",
          email: "",
          status: "Activo",
          subscriptionPlanId: null,
          joinDate: defaultJoinDate,
          primaryMemberId: null,
        });
      }
    }
  }, [member, isOpen, form, defaultJoinDate]); 

  const handleSubmit: SubmitHandler<MemberFormValues> = (data) => {
    const submissionData = {
      ...data,
      subscriptionPlanId: data.subscriptionPlanId || null,
      primaryMemberId: data.primaryMemberId || null,
    };
    if (member) {
      onSubmit({ ...member, ...submissionData });
    } else {
      onSubmit({ ...submissionData, joinDate: data.joinDate || defaultJoinDate });
    }
    onOpenChange(false);
    setPrimaryMemberPopoverOpen(false);
  };
  
  const potentialPrimaryMembersList = useMemo(() => {
    // console.log("Recalculating potentialPrimaryMembersList. availablePlans:", availablePlans);
    const filteredMembers = allMembers.filter(m => !member || m.id !== member.id);
    return filteredMembers.map(pm => {
      const plan = availablePlans.find(p => p.id === pm.subscriptionPlanId);
      
      // Logic for isDisabled:
      // A member is DISABLED as a primary member option if they have a plan, AND that plan is NOT a family plan.
      // Otherwise (no plan, or has a family plan), they are ENABLED.
      let isActuallyDisabled = false;
      if (plan) { // Member has a plan
        if (plan.isFamilyPlan !== true) { // Plan is NOT a family plan (it's an individual plan)
          isActuallyDisabled = true;
        }
        // If plan.isFamilyPlan IS true, isActuallyDisabled remains false (enabled)
      }
      // If no plan, isActuallyDisabled remains false (enabled)

      // console.log(`Member: ${pm.name}, Plan: ${plan?.name}, isFamilyPlan: ${plan?.isFamilyPlan}, isActuallyDisabled: ${isActuallyDisabled}`);


      const hasFamilyPlan = plan && plan.isFamilyPlan === true;
      const labelSuffix = hasFamilyPlan ? "(Plan Familiar)" : (plan ? `(${plan.name})` : '(Sin Plan Propio)');
      
      return {
        id: pm.id,
        name: pm.name,
        label: `${pm.name} ${labelSuffix}`,
        isDisabled: isActuallyDisabled,
      };
    });
  }, [allMembers, member, availablePlans]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { onOpenChange(open); if (!open) setPrimaryMemberPopoverOpen(false); }}>
      <DialogContent className="sm:max-w-lg max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>{member ? "Editar Miembro" : "Añadir Nuevo Miembro"}</DialogTitle>
          <DialogDescription>
            {member ? "Actualiza los detalles del miembro." : "Completa la información para añadir un nuevo miembro."}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4 py-2">
            <ScrollArea className="h-[calc(80vh-100px)] pr-4"> 
              <div className="space-y-4 p-1">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nombre Completo</FormLabel>
                      <FormControl>
                        <Input placeholder="Ej: Ana Pérez" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name="dni"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>DNI</FormLabel> 
                      <FormControl>
                        <Input placeholder="Ej: 12345678" {...field} type="text" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Correo Electrónico</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="ej: ana.perez@correo.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="hierarchyId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Jerarquía</FormLabel>
                      <Select 
                        onValueChange={field.onChange} 
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecciona una jerarquía" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {availableHierarchies.map(level => (
                            <SelectItem key={level.id} value={level.id}>{level.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="subscriptionPlanId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Plan de Suscripción</FormLabel>
                      <Select 
                        onValueChange={(value) => field.onChange(value === "none" ? null : value)} 
                        value={field.value === null ? "none" : field.value || undefined}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecciona un plan" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">Sin Plan (Individual/Adherente)</SelectItem>
                          {availablePlans.map(plan => (
                            <SelectItem key={plan.id} value={plan.id}>{plan.name} ({plan.duration}) {plan.isFamilyPlan ? "(Plan Familiar)" : ""}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                       <FormDescription>Si es un miembro adherente, usualmente no necesita un plan propio.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="primaryMemberId"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Vincular a Titular (Plan Familiar)</FormLabel>
                       <Popover open={primaryMemberPopoverOpen} onOpenChange={setPrimaryMemberPopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              aria-expanded={primaryMemberPopoverOpen}
                              className={cn(
                                "w-full justify-between",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              {field.value
                                ? potentialPrimaryMembersList.find(
                                    (pm) => pm.id === field.value
                                  )?.name 
                                : "Selecciona un titular o 'Ninguno'"}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                          <Command>
                            <CommandInput placeholder="Buscar titular..." />
                            <CommandEmpty>No se encontró ningún miembro titular.</CommandEmpty>
                            <CommandGroup>
                              <CommandItem
                                value={"none-primary-member"} 
                                key={"none-primary-member"}
                                onSelect={() => {
                                  field.onChange(null);
                                  setPrimaryMemberPopoverOpen(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    field.value === null || field.value === undefined
                                      ? "opacity-100"
                                      : "opacity-0"
                                  )}
                                />
                                Ninguno (Es titular o individual)
                              </CommandItem>
                              {potentialPrimaryMembersList.map(pmItem => (
                                  <CommandItem
                                    value={pmItem.id} 
                                    key={pmItem.id}
                                    onSelect={() => {
                                      if (!pmItem.isDisabled) {
                                        field.onChange(pmItem.id);
                                      }
                                      setPrimaryMemberPopoverOpen(false);
                                    }}
                                    disabled={pmItem.isDisabled}
                                    className={cn(pmItem.isDisabled && "text-muted-foreground opacity-50 cursor-not-allowed")}
                                  >
                                    <Check
                                      className={cn(
                                        "mr-2 h-4 w-4",
                                        pmItem.id === field.value
                                          ? "opacity-100"
                                          : "opacity-0"
                                      )}
                                    />
                                    {pmItem.label}
                                  </CommandItem>
                                )
                              )}
                            </CommandGroup>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormDescription>
                        Un titular puede ser alguien con un Plan Familiar, o sin plan (para asignarle uno).
                        Miembros con planes individuales no pueden ser titulares de adherentes.
                      </FormDescription>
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
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecciona un estado" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Activo">Activo</SelectItem>
                          <SelectItem value="Inactivo">Inactivo</SelectItem>
                          <SelectItem value="Suspendido">Suspendido</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </ScrollArea>
            <DialogFooter className="pt-4 border-t">
              <DialogClose asChild>
                <Button type="button" variant="outline" onClick={() => setPrimaryMemberPopoverOpen(false)}>Cancelar</Button>
              </DialogClose>
              <Button type="submit">
                {member ? "Guardar Cambios" : "Añadir Miembro"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
