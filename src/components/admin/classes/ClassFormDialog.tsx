"use client";

import React, { useEffect, useMemo } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { ClassSchedule } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { iconOptions } from "@/lib/icons";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Activity } from "lucide-react";

const classFormSchema = z.object({
  name: z.string().min(3, "El nombre debe tener al menos 3 caracteres.").max(100),
  instructor: z.string().min(3, "El instructor debe tener al menos 3 caracteres.").max(100),
  time: z.string().min(5, "El horario es requerido.").max(100),
  duration: z.string().min(3, "La duración es requerida.").max(50),
  totalSlots: z.coerce.number().int().min(0, "Los cupos totales no pueden ser negativos."),
  description: z.string().max(500, "La descripción no puede exceder los 500 caracteres.").optional(),
  iconName: z.string().optional(),
  imageUrl: z.string().url("Debe ser una URL válida.").optional().or(z.literal('')),
});

type ClassFormValues = z.infer<typeof classFormSchema>;

interface ClassFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  classItem: ClassSchedule | null;
  onSubmit: (data: ClassSchedule | Omit<ClassSchedule, 'id'>) => void;
}

export function ClassFormDialog({ isOpen, onOpenChange, classItem, onSubmit }: ClassFormDialogProps) {
  const initialIconName = useMemo(() => iconOptions[0]?.value || "", []);
  const initialTotalSlots = 10;

  const form = useForm<ClassFormValues>({
    resolver: zodResolver(classFormSchema),
    defaultValues: {
      name: "",
      instructor: "",
      time: "",
      duration: "",
      totalSlots: initialTotalSlots,
      description: "",
      iconName: initialIconName,
      imageUrl: "",
    },
  });

  useEffect(() => {
    if (isOpen) { 
      if (classItem) {
        form.reset({
          name: classItem.name,
          instructor: classItem.instructor,
          time: classItem.time,
          duration: classItem.duration,
          totalSlots: classItem.totalSlots,
          description: classItem.description || "",
          iconName: classItem.iconName || initialIconName,
          imageUrl: classItem.imageUrl || "",
        });
      } else {
        form.reset({
          name: "",
          instructor: "",
          time: "",
          duration: "",
          totalSlots: initialTotalSlots, 
          description: "",
          iconName: initialIconName,
          imageUrl: "",
        });
      }
    }
  }, [classItem, isOpen, form, initialIconName, initialTotalSlots]);

  const handleSubmit: SubmitHandler<ClassFormValues> = (data) => {
    onOpenChange(false);
    const submissionData = classItem ? { ...classItem, ...data } : data;
    setTimeout(() => onSubmit(submissionData), 150);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2 shrink-0">
          <DialogTitle className="text-2xl flex items-center gap-2">
            <Activity className="h-6 w-6 text-primary" />
            {classItem ? "Editar Clase" : "Programar Clase"}
          </DialogTitle>
          <DialogDescription>
            Configura los detalles de la actividad, instructor y cupos disponibles para la programación del gimnasio.
          </DialogDescription>
        </DialogHeader>
        
        <Separator className="shrink-0" />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <ScrollArea className="flex-1 w-full" type="always">
              <div className="p-6 space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nombre de la Actividad</FormLabel>
                        <FormControl><Input placeholder="Ej: Yoga Flow" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="instructor"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Instructor Responsable</FormLabel>
                        <FormControl><Input placeholder="Nombre del profesor" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <FormField
                    control={form.control}
                    name="time"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Horario</FormLabel>
                        <FormControl><Input placeholder="Ej: Lun, Mié 18:00" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="duration"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Duración</FormLabel>
                        <FormControl><Input placeholder="Ej: 60 min" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="totalSlots"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Cupos Totales</FormLabel>
                        <FormControl><Input type="number" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <FormField
                    control={form.control}
                    name="iconName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Icono</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value || initialIconName} modal={false}>
                          <FormControl>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {iconOptions.map(option => (
                              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="imageUrl"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>URL de Imagen</FormLabel>
                        <FormControl><Input placeholder="https://..." {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Descripción</FormLabel>
                      <FormControl><Textarea placeholder="Detalles de la clase..." {...field} rows={4} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <ScrollBar orientation="vertical" />
            </ScrollArea>
            
            <Separator className="shrink-0" />

            <DialogFooter className="p-6 bg-background shrink-0">
              <DialogClose asChild><Button type="button" variant="ghost">Cancelar</Button></DialogClose>
              <Button type="submit">Guardar Cambios</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}