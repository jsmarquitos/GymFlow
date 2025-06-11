
"use client";

import type { AdminMember, SubscriptionPlan, HierarchyLevel } from "@/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Edit, Trash2, MoreHorizontal, IdCard, Star, Users, Home } from "lucide-react"; 
import { cn } from "@/lib/utils";
import { formatDate, VIP_PLAN_ID, FAMILY_PLAN_ID } from "@/lib/constants"; 
import { useMembers } from "@/hooks/useMembers";

interface MembersTableProps {
  members: AdminMember[];
  availablePlans: SubscriptionPlan[];
  availableHierarchies: HierarchyLevel[];
  onEdit: (member: AdminMember) => void;
  onDelete: (memberId: string) => void;
}

export function MembersTable({ members, availablePlans, availableHierarchies, onEdit, onDelete }: MembersTableProps) {
  const { getMemberById, getDependentsOfMember } = useMembers();

  const getPlanBadge = (planId: string | null) => {
    if (!planId) return <Badge variant="outline" className="text-xs">Sin Plan</Badge>;
    const plan = availablePlans.find(p => p.id === planId);
    if (!plan) return <Badge variant="outline" className="text-xs">Plan Desconocido</Badge>;
    
    let badgeVariant: "default" | "secondary" | "destructive" | "outline" = "secondary";
    let badgeClasses = "text-xs";

    if (plan.id === VIP_PLAN_ID) {
      badgeVariant = "default";
      badgeClasses = cn(badgeClasses, "bg-yellow-500/80 text-black hover:bg-yellow-500/70");
    } else if (plan.id === FAMILY_PLAN_ID) {
      badgeVariant = "default";
      badgeClasses = cn(badgeClasses, "bg-blue-500/80 text-white hover:bg-blue-500/70");
    }
    
    return <Badge variant={badgeVariant} className={badgeClasses}>{plan.name}</Badge>;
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
        className={cn("text-xs",
          status === "Activo" && "bg-green-500/80 text-white hover:bg-green-500/70",
          status === "Inactivo" && "border-yellow-500 text-yellow-600 hover:bg-yellow-500/10",
          status === "Suspendido" && "bg-red-500/80 text-white hover:bg-red-500/70"
        )}
      >
        {status}
      </Badge>
    );
  };

  const getRelationshipInfo = (member: AdminMember) => {
    if (member.primaryMemberId) {
      const primaryMember = typeof getMemberById === 'function' ? getMemberById(member.primaryMemberId) : null;
      return (
        <div className="flex items-center text-xs text-blue-600 dark:text-blue-400" title={`Adherente de ${primaryMember?.name || 'N/A'}`}>
          <Users className="mr-1 h-3 w-3"/> Adherente de: {primaryMember?.name || "Desconocido"}
        </div>
      );
    }
    
    const dependents = typeof getDependentsOfMember === 'function' ? getDependentsOfMember(member.id) : [];
    if (dependents.length > 0) {
      return (
        <div className="flex items-center text-xs text-purple-600 dark:text-purple-400" title={`Titular con ${dependents.length} adherente(s)`}>
         <Home className="mr-1 h-3 w-3" /> Titular ({dependents.length} adher.)
        </div>
      );
    }
    return <span className="text-xs text-muted-foreground">-</span>;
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
            <TableHead>Apellido y Nombre</TableHead>
            <TableHead>DNI</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Jerarquía</TableHead>
            <TableHead>Plan Actual</TableHead>
            <TableHead>Relación Familiar</TableHead>
            <TableHead>Fecha de Ingreso</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="text-right w-[80px]">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((member) => (
            <TableRow key={member.id} className={cn(member.primaryMemberId && "bg-muted/30 hover:bg-muted/50")}>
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
              <TableCell className="text-xs">{getHierarchyName(member.hierarchyId)}</TableCell>
              <TableCell>{getPlanBadge(member.subscriptionPlanId)}</TableCell>
              <TableCell>{getRelationshipInfo(member)}</TableCell>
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

    