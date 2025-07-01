"use client";

import type { AdminMember, SubscriptionPlan, HierarchyLevel } from "@/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Edit, Trash2, MoreHorizontal, IdCard, Star, Users, Home, Award, CalendarDays, Mail, Phone, ShieldCheck, ShieldAlert, ShieldOff, UserCircle } from "lucide-react"; 
import { cn } from "@/lib/utils";
import { formatDate, VIP_PLAN_ID } from "@/lib/constants"; 
import { useMembers } from "@/hooks/useMembers";
import { differenceInYears, parseISO, isValid } from 'date-fns';

interface MembersTableProps {
  members: AdminMember[];
  availablePlans: SubscriptionPlan[];
  availableHierarchies: HierarchyLevel[];
  onEdit: (member: AdminMember) => void;
  onDelete: (memberId: string) => void;
  currentPage: number;
  totalPages: number;
  goToNextPage: () => void;
  goToPreviousPage: () => void;
  totalMembersCount: number;
  itemsPerPage: number;
}

export function MembersTable({ 
  members, 
  availablePlans, 
  availableHierarchies, 
  onEdit, 
  onDelete,
  currentPage,
  totalPages,
  goToNextPage,
  goToPreviousPage,
  totalMembersCount,
  itemsPerPage
}: MembersTableProps) {
  const { getMemberById, getDependentsOfMember } = useMembers();

  const calculateAge = (birthDateString?: string): string => {
    if (!birthDateString) return "-";
    try {
      const birthDate = parseISO(birthDateString);
      if (!isValid(birthDate)) return "-";
      return differenceInYears(new Date(), birthDate).toString();
    } catch {
      return "-";
    }
  };

  const getPlanBadge = (planId: string | null, isPrimaryMemberWithFamilyPlan: boolean) => {
    if (!planId && isPrimaryMemberWithFamilyPlan) {
       const familyPlan = availablePlans.find(p => p.isFamilyPlan === true); 
        if (familyPlan) {
            return <Badge variant="default" className="text-xs bg-blue-500/80 text-white hover:bg-blue-500/70">{familyPlan.name}</Badge>;
        }
    }
    if (!planId) return <Badge variant="outline" className="text-xs">Sin Plan</Badge>;
    
    const plan = availablePlans.find(p => p.id === planId);
    if (!plan) return <Badge variant="outline" className="text-xs">Plan Desc.</Badge>;
    
    let badgeVariant: "default" | "secondary" | "destructive" | "outline" = "secondary";
    let badgeClasses = "text-xs";

    if (plan.id === VIP_PLAN_ID) {
      badgeVariant = "default";
      badgeClasses = cn(badgeClasses, "bg-yellow-500/80 text-black hover:bg-yellow-500/70");
    } else if (plan.isFamilyPlan) { 
      badgeVariant = "default";
      badgeClasses = cn(badgeClasses, "bg-blue-500/80 text-white hover:bg-blue-500/70");
    }
    
    return <Badge variant={badgeVariant} className={badgeClasses}>{plan.name}</Badge>;
  };

  const getHierarchyName = (hierarchyId: string | null | undefined): string => {
    if (!hierarchyId) return "N/A";
    const hierarchy = availableHierarchies.find(h => h.id === hierarchyId);
    return hierarchy ? hierarchy.name : "Desconocida";
  };

  const getStatusBadge = (status: AdminMember["status"]) => {
    let IconComponent;
    let variant: "default" | "outline" | "destructive" = "default";
    let classes = "text-xs";

    switch (status) {
      case "Activo":
        IconComponent = ShieldCheck;
        variant = "default";
        classes = cn(classes, "bg-green-500/80 text-white hover:bg-green-500/70");
        break;
      case "Inactivo":
        IconComponent = ShieldOff;
        variant = "outline";
        classes = cn(classes, "border-yellow-500 text-yellow-600 hover:bg-yellow-500/10");
        break;
      case "Suspendido":
        IconComponent = ShieldAlert;
        variant = "destructive";
        classes = cn(classes, "bg-red-500/80 text-white hover:bg-red-500/70");
        break;
      default:
        IconComponent = UserCircle; 
    }

    return (
      <Badge variant={variant} className={classes}>
        <IconComponent className="mr-1 h-3 w-3" />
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
    const plan = availablePlans.find(p => p.id === member.subscriptionPlanId);

    if (plan?.isFamilyPlan && dependents.length > 0) {
      return (
        <div className="flex items-center text-xs text-purple-600 dark:text-purple-400" title={`Titular con ${dependents.length} adherente(s)`}>
         <Home className="mr-1 h-3 w-3" /> Titular ({dependents.length} adher.)
        </div>
      );
    } else if (plan?.isFamilyPlan && dependents.length === 0) {
        return (
         <div className="flex items-center text-xs text-purple-600 dark:text-purple-400" title={`Titular sin adherentes asignados`}>
           <Home className="mr-1 h-3 w-3" /> Titular (0 adher.)
         </div>
        );
    }
    return <span className="text-xs text-muted-foreground">-</span>;
  };

  if (totalMembersCount === 0) {
    return <p className="text-muted-foreground text-center py-8">No se encontraron miembros.</p>;
  }

  const startIndex = (currentPage - 1) * itemsPerPage + 1;
  const endIndex = Math.min(startIndex + itemsPerPage - 1, totalMembersCount);

  return (
    <div className="rounded-md border shadow-sm">
      <Table>
        <TableCaption>Mostrando {startIndex} a {endIndex} de {totalMembersCount} miembros.</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Jerarquía</TableHead>
            <TableHead>Apellido y Nombre</TableHead>
            <TableHead>Edad</TableHead>
            <TableHead>DNI</TableHead>
            <TableHead>Teléfono</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Plan Actual</TableHead>
            <TableHead>Relación Familiar</TableHead>
            <TableHead>Fecha de Ingreso</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="text-right w-[80px]">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((member) => {
            const isPrimaryMemberWithFamilyPlan = !!(availablePlans.find(p => p.id === member.subscriptionPlanId)?.isFamilyPlan);
            return (
            <TableRow key={member.id} className={cn(member.primaryMemberId && "bg-muted/30 hover:bg-muted/50")}>
              <TableCell className="text-xs">
                <div className="flex items-center">
                  <Award className="mr-1 h-3 w-3 text-muted-foreground"/>
                  {getHierarchyName(member.hierarchyId)}
                </div>
              </TableCell>
              <TableCell className="font-medium">
                <div className="flex items-center">
                  {member.name}
                  {member.subscriptionPlanId === VIP_PLAN_ID && (
                    <Star className="ml-2 h-4 w-4 text-yellow-500 fill-yellow-400" title="Miembro V.I.P." />
                  )}
                </div>
              </TableCell>
              <TableCell className="text-xs text-center">{calculateAge(member.birthDate)}</TableCell>
              <TableCell className="text-xs">
                <div className="flex items-center">
                  <IdCard className="mr-1 h-3 w-3 text-muted-foreground"/> 
                  {member.dni || "-"}
                </div>
              </TableCell>
              <TableCell className="text-xs">
                <div className="flex items-center">
                  <Phone className="mr-1 h-3 w-3 text-muted-foreground"/> 
                  {member.phone || "-"}
                </div>
              </TableCell>
              <TableCell className="text-xs">
                 <div className="flex items-center">
                  <Mail className="mr-1 h-3 w-3 text-muted-foreground"/>
                  {member.email}
                 </div>
              </TableCell>
              <TableCell>{getPlanBadge(member.subscriptionPlanId, isPrimaryMemberWithFamilyPlan)}</TableCell>
              <TableCell>{getRelationshipInfo(member)}</TableCell>
              <TableCell className="text-xs">
                <div className="flex items-center">
                    <CalendarDays className="mr-1 h-3 w-3 text-muted-foreground"/>
                    {formatDate(member.joinDate)}
                </div>
              </TableCell>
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
          );
        })}
        </TableBody>
      </Table>
      <div className="flex items-center justify-between p-4 border-t">
        <div className="text-sm font-semibold text-muted-foreground">
          Total de Miembros: {totalMembersCount}
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground">
            Página {currentPage} de {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={goToPreviousPage}
              disabled={currentPage === 1}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={goToNextPage}
              disabled={currentPage === totalPages}
            >
              Siguiente
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
