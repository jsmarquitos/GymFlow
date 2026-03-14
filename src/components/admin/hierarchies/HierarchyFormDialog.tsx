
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

const hierarchyFormSchema = z.object({
  name: z.string().min(2, "La jerarquía debe tener al menos 2 caracteres.").max(100, "La jerarquía no puede exceder los 100 caracteres."),
  description: z.string().max(300, "La descripción no puede exceder los 300 caracteres.").optional().or(z.literal('')),
});

type HierarchyFormValues = z.infer<typeof hierarchyFormSchema>;

interface HierarchyFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  level: HierarchyLevel | null;
  onSubmit: (data: Pick<HierarchyLevel, 'name' | 'description'>) => void;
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
  }, [level, isOpen, form, defaultFormValues]); 

  const handleSubmit: SubmitHandler<HierarchyFormValues> = (data) => {
    onSubmit(data);
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2 shrink-0">
          <DialogTitle>{level ? "Editar Nivel de Jerarquía" : "Añadir Jerarquía"}</DialogTitle>
          <DialogDescription>
            {level ? "Actualiza los detalles del nivel." : "Completa la información para añadir un nuevo nivel."}
          </DialogDescription>
        </DialogHeader>
        
        <Separator className="shrink-0" />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <ScrollArea className="flex-1 w-full">
              <div className="p-6 space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Jerarquía</FormLabel>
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
              </div>
            </ScrollArea>
            
            <Separator className="shrink-0" />

            <DialogFooter className="p-6 bg-background shrink-0">
              <div className="flex justify-end gap-3 w-full">
                <DialogClose asChild>
                  <Button type="button" variant="outline">Cancelar</Button>
                </DialogClose>
                <Button type="submit">
                  {level ? "Guardar Cambios" : "Añadir Nivel"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
