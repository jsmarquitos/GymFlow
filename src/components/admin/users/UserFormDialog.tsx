
"use client";

import React, { useEffect, useMemo } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { UserProfile, UserRole } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { ScrollArea } from "@/components/ui/scroll-area";

const userRoles: UserRole[] = ['admin', 'reception']; // Removed 'member'

const createUserFormSchema = z.object({
  email: z.string().email("Formato de email inválido.").min(1, "El email es requerido."),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres."),
  confirmPassword: z.string().min(6, "Confirmar contraseña es requerido."),
  role: z.enum(userRoles, { required_error: "El rol es requerido." }),
  displayName: z.string().max(100).optional(),
}).refine(data => data.password === data.confirmPassword, {
  message: "Las contraseñas no coinciden.",
  path: ["confirmPassword"],
});

const editUserRoleFormSchema = z.object({
  role: z.enum(userRoles, { required_error: "El rol es requerido." }),
});


type CreateUserFormValues = z.infer<typeof createUserFormSchema>;
type EditUserRoleFormValues = z.infer<typeof editUserRoleFormSchema>;


interface UserFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  existingUser: UserProfile | null; // Used for editing role
  onSubmitAdd: (data: { email: string; password_plain: string; role: UserRole; displayName?:string }) => void;
  onSubmitEditRole: (userId: string, newRole: UserRole) => void;
}

export function UserFormDialog({ isOpen, onOpenChange, existingUser, onSubmitAdd, onSubmitEditRole }: UserFormDialogProps) {
  
  const isEditMode = !!existingUser;

  const form = useForm<CreateUserFormValues | EditUserRoleFormValues>({
    resolver: zodResolver(isEditMode ? editUserRoleFormSchema : createUserFormSchema),
    defaultValues: isEditMode 
      ? { role: existingUser?.role || 'reception' }  // Default to 'reception' if existing role is somehow invalid
      : { email: "", password: "", confirmPassword: "", role: "reception", displayName: "" }, // Default new users to 'reception'
  });

  useEffect(() => {
    if (isOpen) {
      if (isEditMode && existingUser) {
        // Ensure the role is valid, otherwise default to 'reception'
        const validRole = userRoles.includes(existingUser.role as UserRole) ? existingUser.role : 'reception';
        form.reset({ role: validRole as UserRole });
      } else {
        form.reset({ email: "", password: "", confirmPassword: "", role: "reception", displayName: "" });
      }
    }
  }, [existingUser, isOpen, form, isEditMode]);

  const handleSubmitCallback: SubmitHandler<CreateUserFormValues | EditUserRoleFormValues> = (data) => {
    if (isEditMode && existingUser) {
        const editData = data as EditUserRoleFormValues;
        onSubmitEditRole(existingUser.id, editData.role);
    } else {
        const createData = data as CreateUserFormValues;
        onSubmitAdd({ 
            email: createData.email, 
            password_plain: createData.password, 
            role: createData.role,
            displayName: createData.displayName 
        });
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>{isEditMode ? `Editar Rol de ${existingUser?.email}` : "Añadir Nuevo Usuario al Sistema"}</DialogTitle>
          <DialogDescription>
            {isEditMode ? "Selecciona el nuevo rol para este usuario." : "Completa la información para crear un nuevo usuario y asignarle un rol."}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitCallback)} className="space-y-4 py-2">
            <ScrollArea className="h-[calc(80vh-180px)] pr-4"> {/* Adjusted height */}
              <div className="space-y-4 p-1">
                {!isEditMode && (
                  <>
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Correo Electrónico</FormLabel>
                          <FormControl>
                            <Input type="email" placeholder="usuario@ejemplo.com" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="displayName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Nombre para Mostrar (Opcional)</FormLabel>
                          <FormControl>
                            <Input placeholder="Nombre Apellido" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contraseña</FormLabel>
                          <FormControl>
                            <Input type="password" placeholder="Mínimo 6 caracteres" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="confirmPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Confirmar Contraseña</FormLabel>
                          <FormControl>
                            <Input type="password" placeholder="Repite la contraseña" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                )}
                
                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Rol del Usuario</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value as UserRole}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecciona un rol" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {userRoles.map(role => (
                            <SelectItem key={role} value={role} className="capitalize">{role.charAt(0).toUpperCase() + role.slice(1)}</SelectItem>
                          ))}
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
                {isEditMode ? "Guardar Cambios de Rol" : "Crear Usuario"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
