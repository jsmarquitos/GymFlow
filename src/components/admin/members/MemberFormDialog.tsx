
"use client";

import React, { useEffect, useMemo } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { AdminMember, SubscriptionPlan, HierarchyLevel } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { ScrollArea } from "@/components/ui/scroll-area";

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
});

type MemberFormValues = z.infer<typeof memberFormSchema>;

interface MemberFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  member: AdminMember | null;
  availablePlans: SubscriptionPlan[];
  availableHierarchies: HierarchyLevel[];
  onSubmit: (data: AdminMember) => void;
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

  const form = useForm<MemberFormValues>({
    resolver: zodResolver(memberFormSchema),
    defaultValues: {
      hierarchyId: "", // Now required, default to empty string for selection
      name: "",
      dni: "", // Now required, default to empty string
      email: "",
      status: "Activo",
      subscriptionPlanId: null,
      joinDate: defaultJoinDate,
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (member) {
        form.reset({
          hierarchyId: member.hierarchyId || "", // Ensure it's a string
          name: member.name,
          dni: member.dni || "", // Ensure it's a string
          email: member.email,
          status: member.status,
          subscriptionPlanId: member.subscriptionPlanId,
          joinDate: member.joinDate,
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
        });
      }
    }
  }, [member, isOpen, form, defaultJoinDate]); 

  const handleSubmit: SubmitHandler<MemberFormValues> = (data) => {
    const submissionData: AdminMember = {
      ...(member || { id: "", joinDate: defaultJoinDate }), 
      ...data,
      id: member ? member.id : `new_${Date.now()}`, 
      joinDate: member ? member.joinDate : data.joinDate || defaultJoinDate,
      subscriptionPlanId: data.subscriptionPlanId || null,
      hierarchyId: data.hierarchyId, // Already a string from form
      dni: data.dni, // Already a string from form
    };
    onSubmit(submissionData);
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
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
                  name="hierarchyId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Jerarquía</FormLabel>
                      <Select 
                        onValueChange={field.onChange} 
                        value={field.value} // field.value will be a string
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecciona una jerarquía" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {/* Removed "Sin Jerarquía" as it's now required */}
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
                          <SelectItem value="none">Sin Plan</SelectItem>
                          {availablePlans.map(plan => (
                            <SelectItem key={plan.id} value={plan.id}>{plan.name} ({plan.duration})</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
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
                <Button type="button" variant="outline">Cancelar</Button>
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
