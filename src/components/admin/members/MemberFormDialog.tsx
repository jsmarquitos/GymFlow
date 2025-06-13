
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
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSubscriptionPlans } from "@/hooks/useSubscriptionPlans";

const SPECIAL_PLAN_ID_NO_PLAN_INDIVIDUAL = "__NO_PLAN_INDIVIDUAL__";
const SPECIAL_PLAN_ID_IS_ADHERENTE = "__IS_ADHERENTE__";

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
}).superRefine((data, ctx) => {
  const isAdherenteMode = data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE;

  if (isAdherenteMode && !data.primaryMemberId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Si el miembro es adherente, debe seleccionar un titular.",
      path: ["primaryMemberId"],
    });
  }

  if (!isAdherenteMode && data.primaryMemberId && data.subscriptionPlanId !== SPECIAL_PLAN_ID_NO_PLAN_INDIVIDUAL) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Solo los miembros configurados como 'Adherente' pueden vincularse a un titular. Si tiene plan propio o es individual sin plan, no puede tener titular.",
      path: ["primaryMemberId"],
    });
  }
});

type MemberFormValues = z.infer<typeof memberFormSchema>;

interface MemberFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  member: AdminMember | null;
  availableHierarchies: HierarchyLevel[];
  onSubmit: (data: Omit<AdminMember, 'id'> | AdminMember) => void;
}

export function MemberFormDialog({
  isOpen,
  onOpenChange,
  member,
  availableHierarchies,
  onSubmit
}: MemberFormDialogProps) {
  const defaultJoinDate = useMemo(() => new Date().toISOString().split('T')[0], []);
  const { members: allMembers } = useMembers();
  const { plans: availablePlans, isLoading: isLoadingPlans } = useSubscriptionPlans();
  const [primaryMemberPopoverOpen, setPrimaryMemberPopoverOpen] = useState(false);

  const form = useForm<MemberFormValues>({
    resolver: zodResolver(memberFormSchema),
    defaultValues: {
      hierarchyId: "",
      name: "",
      dni: "",
      email: "",
      status: "Activo",
      subscriptionPlanId: SPECIAL_PLAN_ID_NO_PLAN_INDIVIDUAL,
      joinDate: defaultJoinDate,
      primaryMemberId: null,
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (member) {
        let formSubscriptionPlanId: string | null = member.subscriptionPlanId;
        if (member.primaryMemberId && member.subscriptionPlanId === null) {
          formSubscriptionPlanId = SPECIAL_PLAN_ID_IS_ADHERENTE;
        } else if (!member.primaryMemberId && member.subscriptionPlanId === null) {
          formSubscriptionPlanId = SPECIAL_PLAN_ID_NO_PLAN_INDIVIDUAL;
        }
        form.reset({
          hierarchyId: member.hierarchyId || (availableHierarchies.length > 0 ? availableHierarchies[0].id : ""),
          name: member.name,
          dni: member.dni || "",
          email: member.email,
          status: member.status,
          subscriptionPlanId: formSubscriptionPlanId,
          joinDate: member.joinDate,
          primaryMemberId: member.primaryMemberId || null,
        });
      } else {
        form.reset({
          hierarchyId: availableHierarchies.length > 0 ? availableHierarchies[0].id : "",
          name: "",
          dni: "",
          email: "",
          status: "Activo",
          subscriptionPlanId: SPECIAL_PLAN_ID_NO_PLAN_INDIVIDUAL,
          joinDate: defaultJoinDate,
          primaryMemberId: null,
        });
      }
    }
  }, [member, isOpen, form, defaultJoinDate, availableHierarchies]);

  const handleSubmitCallback: SubmitHandler<MemberFormValues> = (data) => {
    const actualSubscriptionPlanId =
      (data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE || data.subscriptionPlanId === SPECIAL_PLAN_ID_NO_PLAN_INDIVIDUAL)
      ? null
      : data.subscriptionPlanId;

    const submissionData = {
      ...data,
      subscriptionPlanId: actualSubscriptionPlanId,
      primaryMemberId: data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE ? data.primaryMemberId : null,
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
    // console.log("[MemberFormDialog] Calculating potentialPrimaryMembersList. availablePlans received:", JSON.stringify(availablePlans, null, 2)); // DEBUG
    if (isLoadingPlans || !availablePlans || availablePlans.length === 0) {
      // console.log("[MemberFormDialog] isLoadingPlans is true or availablePlans is empty, returning empty list for now."); // DEBUG
      return [];
    }

    return allMembers
      .filter(pm => !member || pm.id !== member.id)
      .map(pm => {
        const plan = availablePlans.find(p => p.id === pm.subscriptionPlanId);
        // console.log(`[MemberFormDialog] Processing PM: ${pm.name} (ID: ${pm.id}), PlanID: ${pm.subscriptionPlanId}. Found plan:`, plan ? JSON.stringify(plan) : 'Not Found'); // DEBUG

        let itemIsDisabled: boolean;
        let itemLabelSuffix: string;

        if (plan && plan.isFamilyPlan === true) {
          itemIsDisabled = false;
          itemLabelSuffix = `(${plan.name} - Familiar)`;
        } else if (plan && plan.isFamilyPlan === false) {
          itemIsDisabled = true;
          itemLabelSuffix = `(${plan.name} - No es Familiar)`;
        } else {
          itemIsDisabled = true;
          itemLabelSuffix = '(Sin Plan Familiar Asignado)';
        }

        return {
          id: pm.id,
          name: pm.name,
          label: `${pm.name} ${itemLabelSuffix}`,
          isDisabled: itemIsDisabled,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [allMembers, member, availablePlans, isLoadingPlans]);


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
          <form onSubmit={form.handleSubmit(handleSubmitCallback)} className="space-y-4 py-2">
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
                        value={field.value || (availableHierarchies.length > 0 ? availableHierarchies[0].id : "")}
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
                      <FormLabel>Tipo de Membresía / Plan</FormLabel>
                      <Select
                        onValueChange={(value) => {
                          field.onChange(value);
                          if (value !== SPECIAL_PLAN_ID_IS_ADHERENTE) {
                            form.setValue('primaryMemberId', null, { shouldValidate: true });
                          }
                        }}
                        value={field.value || SPECIAL_PLAN_ID_NO_PLAN_INDIVIDUAL}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecciona un tipo o plan" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={SPECIAL_PLAN_ID_NO_PLAN_INDIVIDUAL}>Sin Plan Propio (Individual)</SelectItem>
                          <SelectItem value={SPECIAL_PLAN_ID_IS_ADHERENTE}>Es Adherente (Vincular a Titular)</SelectItem>
                          {availablePlans.map(plan => (
                            <SelectItem key={plan.id} value={plan.id}>{plan.name} ({plan.duration}) {plan.isFamilyPlan ? "(Plan Familiar)" : ""}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        Si es 'Adherente', se requerirá vincular a un titular con Plan Familiar.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {form.watch('subscriptionPlanId') === SPECIAL_PLAN_ID_IS_ADHERENTE && (
                  <FormField
                    control={form.control}
                    name="primaryMemberId"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Vincular a Titular (Con Plan Familiar)</FormLabel>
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
                                  : "Selecciona un titular"}
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                            <Command>
                              <CommandInput placeholder="Buscar titular..." />
                              <CommandList>
                                <CommandEmpty>No se encontró ningún miembro titular elegible.</CommandEmpty>
                                <CommandGroup>
                                  {potentialPrimaryMembersList.map(pmItem => (
                                    <CommandItem
                                      value={pmItem.label}
                                      key={pmItem.id}
                                      onSelect={() => {
                                        // console.log("[MemberFormDialog] CommandItem onSelect - Attempting to select:", pmItem.label, "ID:", pmItem.id, "IsDisabled:", pmItem.isDisabled); // DEBUG
                                        if (!pmItem.isDisabled) {
                                          form.setValue('primaryMemberId', pmItem.id, {
                                            shouldValidate: true,
                                            shouldDirty: true,
                                            shouldTouch: true
                                          });
                                          setPrimaryMemberPopoverOpen(false);
                                          // console.log("[MemberFormDialog] Form value for primaryMemberId after setValue:", form.getValues("primaryMemberId")); // DEBUG
                                        } else {
                                          // console.log("[MemberFormDialog] Selection prevented for disabled item:", pmItem.label); // DEBUG
                                        }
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
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                        <FormDescription>
                          Solo se listan miembros con un Plan Familiar activo.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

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
