
"use client";

import React, { useEffect, useMemo } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { HierarchyLevel } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

const hierarchyFormSchema = z.object({
  name: z.string().min(3, "El nombre debe tener al menos 3 caracteres.").max(100, "El nombre no puede exceder los 100 caracteres."),
  description: z.string().max(300, "La descripción no puede exceder los 300 caracteres.").optional().or(z.literal('')),
});

type HierarchyFormValues = z.infer<typeof hierarchyFormSchema>;

interface HierarchyFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  level: HierarchyLevel | null;
  onSubmit: (data: HierarchyLevel | Omit<HierarchyLevel, 'id'>) => void;
}

export function HierarchyFormDialog({ isOpen, onOpenChange, level, onSubmit }: HierarchyFormDialogProps) {
  const defaultFormValues = useMemo(() => ({
    name: "",
    description: "",
  }), []);
  
  const form = useForm<HierarchyFormValues>({
    resolver: zodResolver(hierarchyFormSchema),
    defaultValues: defaultFormValues,
  });

  useEffect(() => {
    if (isOpen) {
      if (level) {
        form.reset({
          name: level.name,
          description: level.description || "",
        });
      } else {
        form.reset(defaultFormValues);
      }
    }
  }, [level, isOpen, form, defaultFormValues]); // Added 'form' to dependencies

  const handleSubmit: SubmitHandler<HierarchyFormValues> = (data) => {
    if (level) {
      onSubmit({ ...level, ...data });
    } else {
      onSubmit(data);
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{level ? "Editar Nivel de Jerarquía" : "Añadir Nuevo Nivel de Jerarquía"}</DialogTitle>
          <DialogDescription>
            {level ? "Actualiza los detalles del nivel." : "Completa la información para añadir un nuevo nivel."}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4 py-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nombre del Nivel</FormLabel>
                  <FormControl>
                    <Input placeholder="Ej: Avanzado, Competidor" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descripción (Opcional)</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Breve descripción del nivel de jerarquía..." {...field} rows={3}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
               <DialogClose asChild>
                <Button type="button" variant="outline">Cancelar</Button>
              </DialogClose>
              <Button type="submit">
                {level ? "Guardar Cambios" : "Añadir Nivel"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
