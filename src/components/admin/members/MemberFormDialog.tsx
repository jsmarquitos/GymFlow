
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
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { format, parseISO, parse, isValid } from "date-fns";
import { es } from "date-fns/locale";
import { useSubscriptionPlans } from "@/hooks/useSubscriptionPlans";
import { useGymSettings } from "@/hooks/useGymSettings";
import { Checkbox } from "@/components/ui/checkbox";

const SPECIAL_PLAN_ID_IS_ADHERENTE = "__IS_ADHERENTE__";
const NO_HIERARCHY_VALUE = "__NO_HIERARCHY__";

const createMemberFormSchema = (allMembers: AdminMember[], currentMemberId?: string | null) => z.object({
  hierarchyId: z.string().nullable().optional(),
  name: z.string().min(3, "El nombre debe tener al menos 3 caracteres.").max(100),
  birthDate: z.string().optional().nullable().refine((val) => {
    if (!val || val.trim() === '') return true; // Allow empty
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
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Si el miembro es adherente, debe seleccionar un titular.",
      path: ["primaryMemberId"],
    });
  }

  if (!isAdherenteMode && data.primaryMemberId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Solo los miembros configurados como 'Adherente' pueden vincularse a un titular. Si tiene un plan propio, no puede tener titular.",
      path: ["primaryMemberId"],
    });
  }
  
  if (!isAdherenteMode && !data.subscriptionPlanId) {
     ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Debe seleccionar un plan específico o configurar al miembro como adherente.",
      path: ["subscriptionPlanId"],
    });
  }

  // Validación de DNI único
  if (data.dni) {
    const dniExists = allMembers.some(
      (m) => m.dni === data.dni && m.id !== currentMemberId 
    );
    if (dniExists) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Este DNI ya está registrado para otro miembro.",
        path: ["dni"],
      });
    }
  }

  // Validación de email único, solo si el email es proporcionado
  if (data.email && data.email.trim() !== "") {
    const emailExists = allMembers.some(
      (m) => m.email && m.email.toLowerCase() === data.email.toLowerCase() && m.id !== currentMemberId
    );
    if (emailExists) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Este correo electrónico ya está registrado para otro miembro.",
        path: ["email"],
      });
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
  const { members: allMembers, getDependentsOfMember } = useMembers();
  const { settings, isLoading: isLoadingGymSettings } = useGymSettings(); 
  const [primaryMemberPopoverOpen, setPrimaryMemberPopoverOpen] = useState(false);
  const [titularSearch, setTitularSearch] = useState('');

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
      setTitularSearch(''); 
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
        form.reset({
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
        });
      }
    }
  }, [member, isOpen, form, defaultJoinDate, availableHierarchies]);

  const capitalizeWords = (str: string | null | undefined): string => {
    if (!str) return "";
    return str
      .toLowerCase()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const handleSubmitCallback: SubmitHandler<MemberFormValues> = (data) => {
    const actualSubscriptionPlanId =
      (data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE)
      ? null
      : data.subscriptionPlanId;

    const actualHierarchyId = data.hierarchyId === NO_HIERARCHY_VALUE ? null : data.hierarchyId;

    let birthDateForDb: string | null = null;
    if (data.birthDate) {
        try {
            const parsedDate = parse(data.birthDate, 'dd/MM/yyyy', new Date());
            if (isValid(parsedDate)) {
                birthDateForDb = format(parsedDate, 'yyyy-MM-dd');
            }
        } catch (e) {
            console.warn("Could not parse birthDate from form input, saving as null:", data.birthDate);
        }
    }

    // Explicitly construct the submission data to avoid polluting Firestore with UI-only calculated fields (like lastPaymentDate)
    const submissionData: Omit<AdminMember, 'id'> = {
      name: capitalizeWords(data.name),
      email: (data.email && data.email.trim() !== "") ? data.email.trim() : null,
      joinDate: data.joinDate || member?.joinDate || defaultJoinDate,
      birthDate: birthDateForDb,
      status: data.status,
      subscriptionPlanId: actualSubscriptionPlanId,
      dni: data.dni,
      phone: data.phone || "",
      hierarchyId: actualHierarchyId,
      primaryMemberId: data.subscriptionPlanId === SPECIAL_PLAN_ID_IS_ADHERENTE ? data.primaryMemberId : null,
      isStaff: !!data.isStaff,
    };

    if (member) {
      onSubmit({ ...submissionData, id: member.id } as AdminMember);
    } else {
      onSubmit(submissionData);
    }
    onOpenChange(false);
    setPrimaryMemberPopoverOpen(false);
    setTitularSearch('');
  };

  const potentialPrimaryMembersList = useMemo(() => {
    if (isLoadingGymSettings || !settings || !availablePlans || availablePlans.length === 0) {
      return [];
    }
    const maxDependentsAllowed = settings.maxFamilyDependents ?? 2;

    return allMembers
      .filter(pm => !member || pm.id !== member.id) 
      .map(pm => {
        const plan = availablePlans.find(p => p.id === pm.subscriptionPlanId);
        const existingDependents = getDependentsOfMember(pm.id);
        
        let itemIsDisabled: boolean;
        let itemLabelSuffix: string;

        if (plan && plan.isFamilyPlan === true) {
          const canAcceptNewDependent = existingDependents.length < maxDependentsAllowed;
          if (canAcceptNewDependent) {
            itemIsDisabled = false;
            itemLabelSuffix = `(Familiar, ${existingDependents.length}/${maxDependentsAllowed} adher.)`;
          } else {
            itemIsDisabled = true;
            itemLabelSuffix = `(Familiar, LÍMITE ALCANZADO ${existingDependents.length}/${maxDependentsAllowed})`;
          }
        } else if (plan && plan.isFamilyPlan === false) {
          itemIsDisabled = true;
          itemLabelSuffix = `(${plan.name} - No Familiar)`;
        } else { 
          itemIsDisabled = true;
          itemLabelSuffix = '(Sin Plan Familiar Asignado)';
        }
        return {
          id: pm.id,
          name: pm.name,
          dni: pm.dni || "N/A",
          label: `${pm.name} (DNI: ${pm.dni || "N/A"}) ${itemLabelSuffix}`,
          isDisabled: itemIsDisabled,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [allMembers, member, availablePlans, isLoadingGymSettings, settings, getDependentsOfMember]);


  return (
    <Dialog open={isOpen} onOpenChange={(open) => { 
        onOpenChange(open); 
        if (!open) {
            setPrimaryMemberPopoverOpen(false);
            setTitularSearch(''); 
        }
    }}>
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                    name="birthDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Fecha de Nacimiento</FormLabel>
                         <FormControl>
                            <Input
                              placeholder="DD/MM/AAAA"
                              {...field}
                              value={field.value ?? ''}
                              onChange={(e) => {
                                let value = e.target.value.replace(/\D/g, '');
                                if (value.length > 2) {
                                  value = `${value.slice(0, 2)}/${value.slice(2)}`;
                                }
                                if (value.length > 5) {
                                  value = `${value.slice(0, 5)}/${value.slice(5, 9)}`;
                                }
                                field.onChange(value);
                              }}
                              maxLength={10}
                            />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                 <FormField
                  control={form.control}
                  name="dni"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>DNI (8 dígitos, único)</FormLabel>
                      <FormControl>
                        <Input placeholder="Ej: 12345678" {...field} type="text" maxLength={8} />
                      </FormControl>
                      <FormDescription>
                        El DNI se usará como contraseña inicial para que el miembro inicie sesión.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="isStaff"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4 bg-muted/20">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>¿Es Personal / Recepcionista?</FormLabel>
                        <FormDescription>
                          Marcar si este miembro debe registrar ingreso y egreso laboral en el check-in.
                        </FormDescription>
                      </div>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Teléfono (Opcional)</FormLabel>
                      <FormControl>
                        <Input type="tel" placeholder="Ej: 1122334455" {...field} />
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
                      <FormLabel>Correo Electrónico (Opcional, único)</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="ej: ana.perez@correo.com" {...field} value={field.value ?? ''} />
                      </FormControl>
                       <FormDescription>
                        Si se proporciona, se creará una cuenta de usuario para que el miembro pueda iniciar sesión.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="hierarchyId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Jerarquía (Opcional)</FormLabel>
                      <Select
                        onValueChange={(value) => field.onChange(value === NO_HIERARCHY_VALUE ? null : value)}
                        value={field.value || NO_HIERARCHY_VALUE}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecciona una jerarquía" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                           <SelectItem value={NO_HIERARCHY_VALUE}>Sin Jerarquía</SelectItem>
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
                        value={field.value || SPECIAL_PLAN_ID_IS_ADHERENTE}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecciona un tipo o plan" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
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
                        <Popover open={primaryMemberPopoverOpen} onOpenChange={(open) => {
                           setPrimaryMemberPopoverOpen(open);
                           if (!open) setTitularSearch(''); 
                        }}>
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
                              <CommandInput 
                                placeholder="Buscar titular (nombre o DNI)..."
                                value={titularSearch}
                                onValueChange={setTitularSearch}
                              />
                              <CommandList>
                                {titularSearch.trim() === '' ? (
                                  <div className="py-6 text-center text-sm text-muted-foreground">
                                    Escribe el nombre o DNI del titular.
                                  </div>
                                ) : (
                                  <>
                                    <CommandEmpty>No se encontró ningún miembro titular elegible.</CommandEmpty>
                                    <CommandGroup>
                                      {potentialPrimaryMembersList
                                        .filter(pmItem => 
                                          pmItem.label.toLowerCase().includes(titularSearch.toLowerCase())
                                        )
                                        .map(pmItem => (
                                        <CommandItem
                                          key={pmItem.id}
                                          value={pmItem.label} 
                                          onSelect={() => {
                                            if (!pmItem.isDisabled) {
                                              form.setValue('primaryMemberId', pmItem.id, {
                                                shouldValidate: true,
                                                shouldDirty: true,
                                                shouldTouch: true
                                              });
                                              setPrimaryMemberPopoverOpen(false);
                                              setTitularSearch(''); 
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
                                  </>
                                )}
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                        <FormDescription>
                          Solo se listan miembros con Plan Familiar activo y cupo disponible. Escribe para buscar por nombre o DNI.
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
                <Button type="button" variant="outline" onClick={() => {
                    setPrimaryMemberPopoverOpen(false);
                    setTitularSearch('');
                }}>Cancelar</Button>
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
