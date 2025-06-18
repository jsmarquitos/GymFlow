
"use client";

import type { UserProfile } from "@/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Edit, Trash2, MoreHorizontal, ShieldCheck, UserCheck, UserCog, Mail } from "lucide-react";
import { cn } from "@/lib/utils";

interface UsersTableProps {
  users: UserProfile[];
  onEditRole: (user: UserProfile) => void; // For now, edit primarily means changing role
  onDelete: (user: UserProfile) => void;
}

export function UsersTable({ users, onEditRole, onDelete }: UsersTableProps) {

  const getRoleBadge = (role?: UserProfile["role"]) => {
    let IconComponent;
    let variant: "default" | "secondary" | "outline" = "outline";
    let classes = "text-xs capitalize";

    switch (role) {
      case "admin":
        IconComponent = ShieldCheck;
        variant = "default";
        classes = cn(classes, "bg-primary text-primary-foreground");
        break;
      case "reception":
        IconComponent = UserCog;
        variant = "secondary";
        classes = cn(classes, "bg-accent text-accent-foreground");
        break;
      case "member":
        IconComponent = UserCheck;
        variant = "outline";
        break;
      default:
        IconComponent = UserCheck; // Fallback icon
        role = "desconocido";
    }

    return (
      <Badge variant={variant} className={classes}>
        <IconComponent className="mr-1 h-3 w-3" />
        {role}
      </Badge>
    );
  };


  if (users.length === 0) {
    return <p className="text-muted-foreground text-center py-8">No hay usuarios registrados en el sistema.</p>;
  }

  return (
    <div className="rounded-md border shadow-sm">
      <Table>
        <TableCaption>Lista de usuarios registrados en el sistema y sus roles.</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Nombre para Mostrar / Email</TableHead>
            <TableHead>Rol Asignado</TableHead>
            <TableHead className="text-right w-[100px]">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>
                <div className="font-medium">{user.displayName || user.email}</div>
                {user.displayName && <div className="text-xs text-muted-foreground flex items-center"><Mail className="mr-1 h-3 w-3"/>{user.email}</div>}
              </TableCell>
              <TableCell>{getRoleBadge(user.role)}</TableCell>
              <TableCell className="text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-8 w-8 p-0">
                      <span className="sr-only">Abrir menú</span>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onEditRole(user)}>
                      <Edit className="mr-2 h-4 w-4" /> Editar Rol
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onDelete(user)} className="text-destructive focus:text-destructive focus:bg-destructive/10">
                      <Trash2 className="mr-2 h-4 w-4" /> Eliminar Documento de Rol
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
