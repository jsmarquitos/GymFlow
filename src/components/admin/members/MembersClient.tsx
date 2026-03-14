
"use client";

import { useState, useMemo, useEffect } from "react";
import type { AdminMember, PaymentRecord } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PlusCircle, Loader2, Search, UploadCloud, Users2, AlertTriangle } from "lucide-react";
import { MembersTable } from "./MembersTable";
import { MemberFormDialog } from "./MemberFormDialog";
import { ImportMembersDialog, type ImportResult } from "./ImportMembersDialog";
import { HierarchyBreakdownDialog } from "./HierarchyBreakdownDialog";
import { useHierarchyLevels } from "@/hooks/useHierarchyLevels";
import { useSubscriptionPlans } from "@/hooks/useSubscriptionPlans";
import { useMembers } from "@/hooks/useMembers"; 
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useGymSettings } from "@/hooks/useGymSettings";
import { useRouter } from "next/navigation";
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { usePayments } from "@/hooks/usePayments"; // Import usePayments
import { differenceInDays, parseISO } from "date-fns";

export type MemberWithPaymentStatus = AdminMember & {
  paymentStatus: 'Al día' | 'Vencido' | 'Inactivo por Deuda' | 'Sin Pagos' | 'N/A';
  lastPaymentDate?: string;
};

const PAYMENT_STATUS_OPTIONS: MemberWithPaymentStatus['paymentStatus'][] = ['Al día', 'Vencido', 'Inactivo por Deuda', 'Sin Pagos', 'N/A'];

export function MembersClient() {
  const { members, addMember, updateMember, deleteMember, isLoading: isLoadingMembers, getMemberByDni } = useMembers();
  const { hierarchyLevels, isLoading: isLoadingHierarchies, getHierarchyLevelById } = useHierarchyLevels();
  const { plans: availablePlans, isLoading: isLoadingPlans, getPlanById } = useSubscriptionPlans();
  const { settings, isLoading: isLoadingGymSettings } = useGymSettings();
  const { createNewUserWithRole } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const { payments, isLoading: isLoadingPayments } = usePayments(); // Get payments

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<AdminMember | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | AdminMember['status']>("all");
  const [filterPaymentStatus, setFilterPaymentStatus] = useState<"all" | MemberWithPaymentStatus['paymentStatus']>("all");
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [promptForPayment, setPromptForPayment] = useState<{ id: string; name: string } | null>(null);
  const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  const handleAddMemberSubmit = async (memberData: Omit<AdminMember, 'id'>) => {
    // Close form immediately to avoid UI freeze during long auth creation
    setIsFormOpen(false);
    
    const addedMember = await addMember(memberData);
    if (!addedMember) {
        return;
    }
    if (addedMember.email) {
        await createNewUserWithRole(
            addedMember.email,
            addedMember.dni || addedMember.email,
            'member',
            addedMember.name,
            addedMember.id
        );
    } else {
         toast({
            title: "Miembro registrado sin email",
            description: "Se ha registrado el miembro, pero falta el mail, por lo que no podrá reservar clases en el futuro.",
            variant: 'default',
            duration: 8000
        });
    }
    toast({
        title: "Miembro Creado Exitosamente",
        description: `El miembro "${addedMember.name}" ha sido guardado.`,
        duration: 4000
    });
    
    // Use a small timeout to allow the previous modal's cleanup to complete 100%
    setTimeout(() => {
      setPromptForPayment({ id: addedMember.id, name: addedMember.name });
    }, 300);
  };

  const handleUpdateMemberSubmit = async (updatedMemberData: AdminMember) => {
    setIsFormOpen(false);
    await updateMember(updatedMemberData);
    toast({ title: "Miembro Actualizado", description: `El miembro "${updatedMemberData.name}" ha sido actualizado.` });
  };

  const handleDeleteMember = async (memberId: string) => {
    const memberToDelete = members.find(m => m.id === memberId);
    await deleteMember(memberId);
    if (memberToDelete) {
      toast({ 
        title: "Miembro Eliminado", 
        description: `El miembro "${memberToDelete.name}" ha sido eliminado.`, 
        variant: "destructive",
        duration: 5000 
      });
    }
  };

  const openFormForAdd = () => {
    setEditingMember(null);
    setIsFormOpen(true);
  };

  const openFormForEdit = (member: AdminMember) => {
    setEditingMember(member);
    setIsFormOpen(true);
  };

  const membersWithPaymentStatus = useMemo((): MemberWithPaymentStatus[] => {
    const today = new Date();
    today.setHours(0,0,0,0);

    return members.map(member => {
      let paymentStatus: MemberWithPaymentStatus['paymentStatus'] = 'N/A';
      let lastPaymentDate: string | undefined = undefined;

      if (member.primaryMemberId) {
        paymentStatus = 'N/A';
      } else {
        const memberPayments = payments
          .filter(p => p.memberId === member.id && p.status === 'Pagado')
          .sort((a,b) => new Date(b.coveredPeriodEnd).getTime() - new Date(a.coveredPeriodEnd).getTime());
        
        const latestPayment = memberPayments[0];

        if (!latestPayment) {
          paymentStatus = 'Sin Pagos';
        } else {
          lastPaymentDate = latestPayment.paymentDate;
          const paidUntilDate = parseISO(latestPayment.coveredPeriodEnd);
          if (paidUntilDate >= today) {
            paymentStatus = 'Al día';
          } else {
            const daysOverdue = differenceInDays(today, paidUntilDate);
            if (daysOverdue > 60) {
              paymentStatus = 'Inactivo por Deuda';
            } else {
              paymentStatus = 'Vencido';
            }
          }
        }
      }
      return { ...member, paymentStatus, lastPaymentDate };
    });
  }, [members, payments]);

  const filteredMembers = useMemo(() => {
    let filtered = membersWithPaymentStatus;

    if (filterStatus !== "all") {
      filtered = filtered.filter(member => member.status === filterStatus);
    }
    
    if (filterPaymentStatus !== "all") {
      filtered = filtered.filter(member => member.paymentStatus === filterPaymentStatus);
    }

    if (searchTerm.trim()) {
      const lowercasedFilter = searchTerm.toLowerCase();
      filtered = filtered.filter(member =>
          member.name.toLowerCase().includes(lowercasedFilter) ||
          (member.email && member.email.toLowerCase().includes(lowercasedFilter)) ||
          (member.dni && member.dni.includes(lowercasedFilter))
      );
    }
    
    return filtered;
  }, [membersWithPaymentStatus, searchTerm, filterStatus, filterPaymentStatus]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterStatus, filterPaymentStatus]);

  const totalPages = Math.ceil(filteredMembers.length / itemsPerPage);

  const paginatedMembers = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredMembers.slice(startIndex, endIndex);
  }, [filteredMembers, currentPage, itemsPerPage]);

  const goToNextPage = () => {
    setCurrentPage((prev) => Math.min(prev + 1, totalPages));
  };

  const goToPreviousPage = () => {
    setCurrentPage((prev) => Math.max(prev - 1, 1));
  };

  const validateMemberData = (data: any, rowIndex: number): { validData: Omit<AdminMember, 'id'> | null; error: string | null } => {
    if (!data.name || typeof data.name !== 'string' || data.name.length < 3) return { validData: null, error: `Fila ${rowIndex + 2}: Nombre inválido.` };
    if (!data.dni || !/^\d{8}$/.test(String(data.dni))) return { validData: null, error: `Fila ${rowIndex + 2}: DNI inválido (8 dígitos).` };
    if (getMemberByDni(String(data.dni))) return { validData: null, error: `Fila ${rowIndex + 2}: DNI ${data.dni} ya existe.` };
    return {
      validData: {
        name: String(data.name),
        email: data.email ? String(data.email) : null,
        dni: String(data.dni),
        joinDate: data.joinDate || format(new Date(), "yyyy-MM-dd"),
        status: (data.status as any) || "Activo",
        subscriptionPlanId: data.subscriptionPlanId || null,
        phone: data.phone ? String(data.phone) : "",
        hierarchyId: data.hierarchyId || null,
        primaryMemberId: data.primaryMemberId || null,
        isStaff: !!data.isStaff,
      }, error: null
    };
  };

  const handleImportFile = async (file: File): Promise<ImportResult> => {
    const results: ImportResult = { successCount: 0, errorCount: 0, errors: [] };
    return new Promise((resolve) => {
      const fileReader = new FileReader();
      fileReader.onload = async (event) => {
        try {
          const fileData = event.target?.result;
          let parsedData: any[] = [];
          if (file.name.endsWith('.csv')) {
            const csvResult = Papa.parse(fileData as string, { header: true, skipEmptyLines: true });
            parsedData = csvResult.data;
          } else {
            const workbook = XLSX.read(fileData, { type: 'binary' });
            const worksheet = workbook.Sheets[workbook.SheetNames[0]];
            parsedData = XLSX.utils.sheet_to_json(worksheet);
          }
          for (let i = 0; i < parsedData.length; i++) {
            const { validData, error } = validateMemberData(parsedData[i], i);
            if (error) { results.errors.push({ row: i, message: error, data: parsedData[i] }); results.errorCount++; continue; }
            if (validData) {
              const added = await addMember(validData);
              if (added) results.successCount++; else results.errorCount++;
            }
          }
          resolve(results);
        } catch (e) {
          resolve({ ...results, errorCount: 1 });
        }
      };
      if (file.name.endsWith('.csv')) fileReader.readAsText(file); else fileReader.readAsBinaryString(file);
    });
  };

  const isCapacityReached = useMemo(() => {
    if (!settings?.memberCapacity || settings.memberCapacity <= 0) return false;
    return members.length >= settings.memberCapacity;
  }, [members, settings]);

  const capacityPercentage = useMemo(() => {
    if (!settings?.memberCapacity || settings.memberCapacity <= 0) return 0;
    return (members.length / settings.memberCapacity) * 100;
  }, [members.length, settings]);

  if (isLoadingMembers || isLoadingHierarchies || isLoadingPlans || isLoadingGymSettings || isLoadingPayments) {
    return (
      <div className="flex justify-center items-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Cargando datos...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">Gestión de Miembros</h2>
          <p className="text-sm text-muted-foreground">Administra los perfiles de los miembros.</p>
        </div>
        <button
          onClick={() => setIsBreakdownOpen(true)}
          className="text-left rounded-lg transition-transform hover:scale-[1.02] focus:outline-none"
        >
          <div className="flex flex-col gap-2 rounded-lg border bg-card p-3 shadow-sm shrink-0 w-48">
            <div className="flex items-start justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                    <Users2 className="h-6 w-6 text-primary" />
                </div>
                <div className="text-right">
                    <div className="text-2xl font-bold">{members.length}</div>
                    {settings?.memberCapacity && <p className="text-xs text-muted-foreground">de {settings.memberCapacity}</p>}
                </div>
            </div>
            {settings?.memberCapacity && <Progress value={capacityPercentage} className="h-1.5 mt-1" />}
          </div>
        </button>
      </div>
      
      {isCapacityReached && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Capacidad Máxima Alcanzada</AlertTitle>
          <AlertDescription>Límite de {settings?.memberCapacity} miembros alcanzado.</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex flex-col sm:flex-row gap-4 w-full flex-grow">
          <div className="relative flex-grow sm:flex-grow-0 sm:w-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 w-full"
            />
          </div>
          <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v as any)}>
            <SelectTrigger className="w-full sm:w-auto sm:min-w-[180px]"><SelectValue placeholder="Estado" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="Activo">Activos</SelectItem>
              <SelectItem value="Inactivo">Inactivos</SelectItem>
              <SelectItem value="Suspendido">Suspendidos</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex gap-2 w-full sm:w-auto">
          <Button onClick={() => setIsImportDialogOpen(true)} variant="outline" disabled={isCapacityReached}>
            <UploadCloud className="mr-2 h-4 w-4" /> Importar
          </Button>
          <Button onClick={openFormForAdd} disabled={isCapacityReached}>
            <PlusCircle className="mr-2 h-4 w-4" /> Añadir
          </Button>
        </div>
      </div>

      <MembersTable
        members={paginatedMembers}
        availablePlans={availablePlans}
        availableHierarchies={hierarchyLevels}
        onEdit={openFormForEdit}
        onDelete={handleDeleteMember}
        currentPage={currentPage}
        totalPages={totalPages}
        goToNextPage={goToNextPage}
        goToPreviousPage={goToPreviousPage}
        totalMembersCount={filteredMembers.length}
        itemsPerPage={itemsPerPage}
      />

      <MemberFormDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        member={editingMember}
        availablePlans={availablePlans} 
        availableHierarchies={hierarchyLevels}
        onSubmit={editingMember ? handleUpdateMemberSubmit : handleAddMemberSubmit}
      />

      <ImportMembersDialog
        isOpen={isImportDialogOpen}
        onOpenChange={setIsImportDialogOpen}
        onImportFile={handleImportFile}
      />

      <HierarchyBreakdownDialog
        isOpen={isBreakdownOpen}
        onOpenChange={setIsBreakdownOpen}
        members={members}
        hierarchies={hierarchyLevels}
      />

      <AlertDialog open={!!promptForPayment} onOpenChange={(isOpen) => !isOpen && setPromptForPayment(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Registrar Primer Pago?</AlertDialogTitle>
            <AlertDialogDescription>El miembro "{promptForPayment?.name}" ha sido creado.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPromptForPayment(null)}>Ahora No</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (promptForPayment) {
                  router.push(`/admin/payments?newMemberId=${promptForPayment.id}&newMemberName=${encodeURIComponent(promptForPayment.name)}`);
                }
                setPromptForPayment(null);
              }}
            >
              Sí, Registrar Pago
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
