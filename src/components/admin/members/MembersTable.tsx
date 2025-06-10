
"use client";

import type { AdminMember, SubscriptionPlan, HierarchyLevel } from "@/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Edit, Trash2, MoreHorizontal, IdCard, Star } from "lucide-react"; 
import { cn } from "@/lib/utils";
import { formatDate, VIP_PLAN_ID } from "@/lib/constants"; // Import VIP_PLAN_ID

interface MembersTableProps {
  members: AdminMember[];
  availablePlans: SubscriptionPlan[];
  availableHierarchies: HierarchyLevel[];
  onEdit: (member: AdminMember) => void;
  onDelete: (memberId: string) => void;
}

export function MembersTable({ members, availablePlans, availableHierarchies, onEdit, onDelete }: MembersTableProps) {
  const getPlanName = (planId: string | null) => {
    if (!planId) return <Badge variant="outline">Sin Plan</Badge>;
    const plan = availablePlans.find(p => p.id === planId);
    return plan ? <Badge variant="secondary">{plan.name}</Badge> : <Badge variant="outline">Desconocido</Badge>;
  };

  const getHierarchyName = (hierarchyId: string | null | undefined): string => {
    if (!hierarchyId) return "Sin Jerarquía";
    const hierarchy = availableHierarchies.find(h => h.id === hierarchyId);
    return hierarchy ? hierarchy.name : "Desconocida";
  };

  const getStatusBadge = (status: AdminMember["status"]) => {
    return (
      <Badge
        variant={
          status === "Activo" ? "default" :
          status === "Inactivo" ? "outline" :
          "destructive"
        }
        className={cn(
          status === "Activo" && "bg-green-500/80 text-white hover:bg-green-500/70",
          status === "Inactivo" && "border-yellow-500 text-yellow-600 hover:bg-yellow-500/10",
          status === "Suspendido" && "bg-red-500/80 text-white hover:bg-red-500/70"
        )}
      >
        {status}
      </Badge>
    );
  };

  if (members.length === 0) {
    return <p className="text-muted-foreground text-center py-8">No hay miembros registrados.</p>;
  }

  return (
    <div className="rounded-md border shadow-sm">
      <Table>
        <TableCaption>Lista de miembros registrados en el sistema.</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Jerarquía</TableHead>
            <TableHead>Apellido y Nombre</TableHead>
            <TableHead>DNI</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Plan Actual</TableHead>
            <TableHead>Fecha de Ingreso</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="text-right w-[80px]">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((member) => (
            <TableRow key={member.id}>
              <TableCell>{getHierarchyName(member.hierarchyId)}</TableCell>
              <TableCell className="font-medium">
                <div className="flex items-center">
                  {member.name}
                  {member.subscriptionPlanId === VIP_PLAN_ID && (
                    <Star className="ml-2 h-4 w-4 text-yellow-500 fill-yellow-400" title="Miembro V.I.P." />
                  )}
                </div>
              </TableCell>
              <TableCell className="text-xs">
                <div className="flex items-center">
                  <IdCard className="mr-1 h-3 w-3 text-muted-foreground"/> 
                  {member.dni || "-"}
                </div>
              </TableCell>
              <TableCell className="text-xs">{member.email}</TableCell>
              <TableCell>{getPlanName(member.subscriptionPlanId)}</TableCell>
              <TableCell className="text-xs">{formatDate(member.joinDate)}</TableCell>
              <TableCell>{getStatusBadge(member.status)}</TableCell>
              <TableCell className="text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-8 w-8 p-0">
                      <span className="sr-only">Abrir menú</span>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onEdit(member)}>
                      <Edit className="mr-2 h-4 w-4" /> Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onDelete(member.id)} className="text-destructive focus:text-destructive focus:bg-destructive/10">
                      <Trash2 className="mr-2 h-4 w-4" /> Eliminar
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

