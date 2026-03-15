"use client";

import type { AdminMember, SubscriptionPlan, HierarchyLevel } from "@/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Edit, Trash2, MoreHorizontal, Star, Users, Home, CalendarDays, ShieldCheck, ShieldAlert, ShieldOff, UserCircle, Link2, AlertCircle, Clock, CalendarClock, Briefcase } from "lucide-react"; 
import { cn } from "@/lib/utils";
import { formatDate, VIP_PLAN_ID } from "@/lib/constants"; 
import { useMembers } from "@/hooks/useMembers";
import type { MemberWithPaymentStatus } from './MembersClient';
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";

interface MembersTableProps {
  members: MemberWithPaymentStatus[];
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
  onEdit, 
  onDelete,
  currentPage,
  totalPages,
  goToNextPage,
  goToPreviousPage,
  totalMembersCount,
  itemsPerPage
}: MembersTableProps) {
  const { getDependentsOfMember, getMemberById } = useMembers();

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
  
  const getPaymentStatusComponent = (member: MemberWithPaymentStatus) => {
    let statusComponent;
    switch (member.paymentStatus) {
      case 'Al día':
        statusComponent = <Badge variant="default" className="text-xs bg-green-500/80 text-white hover:bg-green-500/70"><ShieldCheck className="mr-1 h-3 w-3" />Al día</Badge>;
        break;
      case 'Vencido':
        statusComponent = <Badge variant="destructive" className="text-xs bg-yellow-500/80 text-black hover:bg-yellow-500/70"><Clock className="mr-1 h-3 w-3" />Vencido</Badge>;
        break;
      case 'Inactivo por Deuda':
        statusComponent = <Badge variant="destructive" className="text-xs"><AlertCircle className="mr-1 h-3 w-3" />Inactivo por Deuda</Badge>;
        break;
      case 'Sin Pagos':
        statusComponent = <Badge variant="outline" className="text-xs">Sin Pagos</Badge>;
        break;
      case 'N/A':
      default:
        statusComponent = <Badge variant="secondary" className="text-xs">N/A</Badge>;
    }
    
    return (
        <div>
            {statusComponent}
            {member.lastPaymentDate && (
                <div className="flex items-center text-xxs text-muted-foreground mt-1">
                    <CalendarClock className="mr-1 h-3 w-3" /> {formatDate(member.lastPaymentDate, 'dd/MM/yy')}
                </div>
            )}
        </div>
    );
  };

  const getRelationshipInfo = (member: AdminMember) => {
    if (member.primaryMemberId) {
      const primaryMember = getMemberById(member.primaryMemberId);
      return (
        <div className="flex flex-col items-start" title={`Adherente de ${primaryMember?.name || 'N/A'}`}>
          <div className="flex items-center text-xs text-blue-600 dark:text-blue-400">
            <Users className="mr-1 h-3 w-3"/> Adherente
          </div>
           {primaryMember && (
            <div className="flex items-center text-xxs text-muted-foreground ml-1">
              <Link2 className="mr-1 h-2.5 w-2.5"/> de {primaryMember.name}
            </div>
          )}
        </div>
      );
    }
    
    const dependents = getDependentsOfMember(member.id);
    const plan = availablePlans.find(p => p.id === member.subscriptionPlanId);

    if (plan?.isFamilyPlan) {
      return (
        <div className="flex items-center text-xs text-purple-600 dark:text-purple-400" title={`Titular con ${dependents.length} adherente(s)`}>
         <Home className="mr-1 h-3 w-3" /> Titular ({dependents.length})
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
    <div className="rounded-md border shadow-sm flex flex-col">
      <ScrollArea className="w-full">
        <Table>
          <TableCaption>Mostrando {startIndex} a {endIndex} de {totalMembersCount} miembros.</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[200px]">Miembro</TableHead>
              <TableHead className="hidden md:table-cell min-w-[150px]">Plan Actual</TableHead>
              <TableHead className="hidden sm:table-cell min-w-[120px]">Estado Miembro</TableHead>
              <TableHead className="hidden lg:table-cell min-w-[150px]">Estado de Pago</TableHead>
              <TableHead className="hidden xl:table-cell min-w-[150px]">Relación Familiar</TableHead>
              <TableHead className="text-right min-w-[100px]">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => {
              const isPrimaryMemberWithFamilyPlan = !!(availablePlans.find(p => p.id === member.subscriptionPlanId)?.isFamilyPlan);
              return (
                <TableRow key={member.id} className={cn(member.primaryMemberId && "bg-muted/30 hover:bg-muted/50")}>
                  <TableCell>
                    <div className="font-medium flex items-center">
                      {member.name}
                      {member.subscriptionPlanId === VIP_PLAN_ID && (
                        <Star className="ml-2 h-4 w-4 text-yellow-500 fill-yellow-400" title="Miembro V.I.P." />
                      )}
                      {member.isStaff && (
                        <Badge variant="outline" className="ml-2 bg-blue-50 text-blue-700 border-blue-200 text-[10px] h-5 py-0 px-1.5 flex items-center">
                          <Briefcase className="mr-1 h-3 w-3" /> Staff
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      DNI: {member.dni || "-"}
                    </div>
                    <div className="sm:hidden mt-2">
                      {getStatusBadge(member.status)}
                    </div>
                     <div className="lg:hidden mt-1">
                      {getPaymentStatusComponent(member)}
                    </div>
                    <div className="md:hidden mt-1">
                      {getPlanBadge(member.subscriptionPlanId, isPrimaryMemberWithFamilyPlan)}
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{getPlanBadge(member.subscriptionPlanId, isPrimaryMemberWithFamilyPlan)}</TableCell>
                  <TableCell className="hidden sm:table-cell">{getStatusBadge(member.status)}</TableCell>
                  <TableCell className="hidden lg:table-cell">{getPaymentStatusComponent(member)}</TableCell>
                  <TableCell className="hidden xl:table-cell">{getRelationshipInfo(member)}</TableCell>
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
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
      <div className="flex items-center justify-between p-4 border-t bg-background">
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