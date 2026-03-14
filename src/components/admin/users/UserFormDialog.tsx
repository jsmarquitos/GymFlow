
"use client";

import React, { useEffect } from "react";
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
import { Separator } from "@/components/ui/separator";

const creatableUserRoles: Exclude<UserRole, 'member'>[] = ['admin', 'reception'];
const editableUserRoles: UserRole[] = ['admin', 'reception', 'member'];

const createUserFormSchema = z.object({
  email: z.string().email("Formato de email inválido.").min(1, "El email es requerido."),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres."),
  confirmPassword: z.string().min(6, "Confirmar contraseña es requerido."),
  role: z.enum(creatableUserRoles, { required_error: "El rol es requerido." }),
  displayName: z.string().max(100).optional(),
}).refine(data => data.password === data.confirmPassword, {
  message: "Las contraseñas no coinciden.",
  path: ["confirmPassword"],
});

const editUserRoleFormSchema = z.object({
  role: z.enum(editableUserRoles, { required_error: "El rol es requerido." }),
});

type CreateUserFormValues = z.infer<typeof createUserFormSchema>;
type EditUserRoleFormValues = z.infer<typeof editUserRoleFormSchema>;

interface UserFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  existingUser: UserProfile | null;
  onSubmitAdd: (data: { email: string; password_plain: string; role: 'admin' | 'reception'; displayName?:string }) => void;
  onSubmitEditRole: (userId: string, newRole: UserRole) => void;
}

export function UserFormDialog({ isOpen, onOpenChange, existingUser, onSubmitAdd, onSubmitEditRole }: UserFormDialogProps) {
  
  const isEditMode = !!existingUser;
  const roleOptions = isEditMode ? editableUserRoles : creatableUserRoles;

  const form = useForm<CreateUserFormValues | EditUserRoleFormValues>({
    resolver: zodResolver(isEditMode ? editUserRoleFormSchema : createUserFormSchema),
    defaultValues: isEditMode 
      ? { role: (existingUser?.role && editableUserRoles.includes(existingUser.role as any)) ? existingUser.role as UserRole : 'reception' }
      : { email: "", password: "", confirmPassword: "", role: "reception", displayName: "" },
  });

  useEffect(() => {
    if (isOpen) {
      if (isEditMode && existingUser) {
        const validRole = (editableUserRoles.includes(existingUser.role as any)) ? existingUser.role as UserRole : 'reception';
        form.reset({ role: validRole });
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
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2 shrink-0">
          <DialogTitle>{isEditMode ? `Editar Rol de ${existingUser?.email}` : "Añadir Nuevo Usuario"}</DialogTitle>
          <DialogDescription>
            {isEditMode ? "Selecciona el nuevo rol para este usuario." : "Completa la información para crear un nuevo usuario y asignarle un rol."}
          </DialogDescription>
        </DialogHeader>
        
        <Separator className="shrink-0" />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitCallback)} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <ScrollArea className="flex-1 w-full">
              <div className="p-6 space-y-6">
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    </div>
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
                          <SelectTrigger className="h-11">
                            <SelectValue placeholder="Selecciona un rol" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {roleOptions.map(role => (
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
            
            <Separator className="shrink-0" />

            <DialogFooter className="p-6 bg-background shrink-0">
              <div className="flex justify-end gap-3 w-full">
                <DialogClose asChild>
                  <Button type="button" variant="outline">Cancelar</Button>
                </DialogClose>
                <Button type="submit" className="px-8 font-bold">
                  {isEditMode ? "Guardar Cambios" : "Crear Usuario"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
