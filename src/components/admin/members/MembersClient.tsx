
"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import type { AdminMember, PaymentRecord } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PlusCircle, Loader2, Search, UploadCloud, Users2, AlertTriangle, Download } from "lucide-react";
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
import { useRouter, useSearchParams } from "next/navigation";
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
import { Progress } from "@/components/ui/progress";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { usePayments } from "@/hooks/usePayments"; 
import { differenceInDays, parseISO, format } from "date-fns";

export type MemberWithPaymentStatus = AdminMember & {
  paymentStatus: 'Al día' | 'Vencido' | 'Inactivo por Deuda' | 'Sin Pagos' | 'N/A';
  lastPaymentDate?: string;
};

export function MembersClient() {
  const { members, addMember, updateMember, deleteMember, isLoading: isLoadingMembers, getMemberByDni } = useMembers();
  const { hierarchyLevels, isLoading: isLoadingHierarchies } = useHierarchyLevels();
  const { plans: availablePlans, isLoading: isLoadingPlans } = useSubscriptionPlans();
  const { settings, isLoading: isLoadingGymSettings } = useGymSettings();
  const { createNewUserWithRole } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { payments, isLoading: isLoadingPayments } = usePayments(); 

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
    setIsFormOpen(false);
    
    const addedMember = await addMember(memberData);
    if (!addedMember) return;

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
            duration: 8000
        });
    }
    
    toast({
        title: "Miembro Creado Exitosamente",
        description: `El miembro "${addedMember.name}" ha sido guardado.`,
        duration: 4000
    });
    
    setTimeout(() => {
      setPromptForPayment({ id: addedMember.id, name: addedMember.name });
    }, 500);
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
      toast({ title: "Miembro Eliminado", description: `El miembro "${memberToDelete.name}" ha sido eliminado.`, variant: "destructive" });
    }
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
    if (filterStatus !== "all") filtered = filtered.filter(m => m.status === filterStatus);
    if (filterPaymentStatus !== "all") filtered = filtered.filter(m => m.paymentStatus === filterPaymentStatus);
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      filtered = filtered.filter(m => m.name.toLowerCase().includes(q) || (m.email && m.email.toLowerCase().includes(q)) || (m.dni && m.dni.includes(q)));
    }
    return filtered;
  }, [membersWithPaymentStatus, searchTerm, filterStatus, filterPaymentStatus]);

  useEffect(() => { setCurrentPage(1); }, [searchTerm, filterStatus, filterPaymentStatus]);

  const totalPages = Math.ceil(filteredMembers.length / itemsPerPage);
  const paginatedMembers = useMemo(() => filteredMembers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage), [filteredMembers, currentPage, itemsPerPage]);

  const handleExportExcel = () => {
    if (filteredMembers.length === 0) {
      toast({ title: "Sin datos", description: "No hay miembros para exportar con los filtros actuales." });
      return;
    }

    const exportData = filteredMembers.map(member => {
      const plan = availablePlans.find(p => p.id === member.subscriptionPlanId);
      const hierarchy = hierarchyLevels.find(h => h.id === member.hierarchyId);
      const primaryMember = member.primaryMemberId ? members.find(m => m.id === member.primaryMemberId) : null;

      return {
        "Nombre Completo": member.name,
        "DNI": member.dni || "",
        "Email": member.email || "",
        "Teléfono": member.phone || "",
        "Fecha de Ingreso": member.joinDate,
        "Fecha de Nacimiento": member.birthDate || "",
        "Estado del Miembro": member.status,
        "Estado de Pago": member.paymentStatus,
        "Plan de Suscripción": plan?.name || (member.primaryMemberId ? "Adherente (Familiar)" : "Sin Plan"),
        "Nivel de Jerarquía": hierarchy?.name || "",
        "Relación": member.primaryMemberId ? "Adherente" : (plan?.isFamilyPlan ? "Titular de Plan Familiar" : "Membresía Individual"),
        "Titular Asociado": primaryMember ? `${primaryMember.name} (DNI: ${primaryMember.dni})` : "",
        "Personal (Staff)": member.isStaff ? "Sí" : "No",
        "Última Cuota Pagada Hasta": member.lastPaymentDate || "N/A"
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Listado de Miembros");
    
    // Configurar anchos de columna para mejor visualización
    const wscols = [
      {wch: 30}, // Nombre
      {wch: 12}, // DNI
      {wch: 30}, // Email
      {wch: 15}, // Telefono
      {wch: 15}, // Fecha Ingreso
      {wch: 18}, // Fecha Nacimiento
      {wch: 18}, // Estado Miembro
      {wch: 18}, // Estado Pago
      {wch: 25}, // Plan
      {wch: 18}, // Jerarquía
      {wch: 25}, // Relación
      {wch: 35}, // Titular Asociado
      {wch: 15}, // Staff
      {wch: 25}  // Ultimo Pago
    ];
    worksheet['!cols'] = wscols;

    const timestamp = format(new Date(), "yyyy-MM-dd_HHmm");
    const fileName = `Listado_Miembros_GymFlow_${timestamp}.xlsx`;
    XLSX.writeFile(workbook, fileName);
    
    toast({ title: "Exportación Completada", description: "El listado de miembros ha sido generado y descargado." });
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
            parsedData = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
          }
          for (let i = 0; i < parsedData.length; i++) {
            const row = parsedData[i];
            if (!row.name || !row.dni || !/^\d{8}$/.test(String(row.dni)) || getMemberByDni(String(row.dni))) {
                results.errors.push({ row: i, message: "Error de validación o DNI duplicado", data: row });
                results.errorCount++;
                continue;
            }
            const added = await addMember({
                name: String(row.name),
                email: row.email || null,
                dni: String(row.dni),
                joinDate: row.joinDate || format(new Date(), "yyyy-MM-dd"),
                status: row.status || "Activo",
                subscriptionPlanId: row.subscriptionPlanId || null,
                phone: row.phone || "",
                hierarchyId: row.hierarchyId || null,
                primaryMemberId: row.primaryMemberId || null,
                isStaff: !!row.isStaff,
            });
            if (added) results.successCount++; else results.errorCount++;
          }
          resolve(results);
        } catch (e) { resolve({ ...results, errorCount: 1 }); }
      };
      if (file.name.endsWith('.csv')) fileReader.readAsText(file); else fileReader.readAsBinaryString(file);
    });
  };

  const capacityPercentage = useMemo(() => settings?.memberCapacity ? (members.length / settings.memberCapacity) * 100 : 0, [members.length, settings]);

  if (isLoadingMembers || isLoadingHierarchies || isLoadingPlans || isLoadingGymSettings || isLoadingPayments) {
    return <div className="flex justify-center items-center p-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /><p className="ml-2">Cargando...</p></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold">Gestión de Miembros</h2>
          <p className="text-sm text-muted-foreground">Administra los perfiles de los miembros.</p>
        </div>
        <button onClick={() => setIsBreakdownOpen(true)} className="w-48 transition-transform hover:scale-[1.02]">
          <div className="rounded-lg border bg-card p-3 shadow-sm flex flex-col gap-2">
            <div className="flex justify-between items-start">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10"><Users2 className="h-6 w-6 text-primary" /></div>
                <div className="text-right"><div className="text-2xl font-bold">{members.length}</div>{settings?.memberCapacity && <p className="text-xs text-muted-foreground">de {settings.memberCapacity}</p>}</div>
            </div>
            {settings?.memberCapacity && <Progress value={capacityPercentage} className="h-1.5" />}
          </div>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div className="flex flex-1 gap-4">
          <div className="relative flex-1 max-w-sm"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Buscar..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" /></div>
          <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v as any)}><SelectTrigger className="w-40"><SelectValue placeholder="Estado" /></SelectTrigger><SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="Activo">Activos</SelectItem><SelectItem value="Inactivo">Inactivos</SelectItem><SelectItem value="Suspendido">Suspendidos</SelectItem></SelectContent></Select>
        </div>
        <div className="flex gap-2 flex-wrap sm:flex-nowrap">
          <Button onClick={handleExportExcel} variant="outline" className="flex-1 sm:flex-none">
            <Download className="mr-2 h-4 w-4" /> Exportar
          </Button>
          <Button onClick={() => setIsImportDialogOpen(true)} variant="outline" className="flex-1 sm:flex-none">
            <UploadCloud className="mr-2 h-4 w-4" /> Importar
          </Button>
          <Button onClick={() => { setEditingMember(null); setIsFormOpen(true); }} className="flex-1 sm:flex-none">
            <PlusCircle className="mr-2 h-4 w-4" /> Añadir
          </Button>
        </div>
      </div>

      <MembersTable
        members={paginatedMembers}
        availablePlans={availablePlans}
        availableHierarchies={hierarchyLevels}
        onEdit={(m) => { setEditingMember(m); setIsFormOpen(true); }}
        onDelete={handleDeleteMember}
        currentPage={currentPage}
        totalPages={totalPages}
        goToNextPage={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
        goToPreviousPage={() => setCurrentPage(p => Math.max(p - 1, 1))}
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

      <ImportMembersDialog isOpen={isImportDialogOpen} onOpenChange={setIsImportDialogOpen} onImportFile={handleImportFile} />
      <HierarchyBreakdownDialog isOpen={isBreakdownOpen} onOpenChange={setIsBreakdownOpen} members={members} hierarchies={hierarchyLevels} />

      <AlertDialog open={!!promptForPayment} onOpenChange={(open) => !open && setPromptForPayment(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>¿Registrar Primer Pago?</AlertDialogTitle><AlertDialogDescription>El miembro "{promptForPayment?.name}" ha sido creado.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Ahora No</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (promptForPayment) router.push(`/admin/payments?newMemberId=${promptForPayment.id}&newMemberName=${encodeURIComponent(promptForPayment.name)}`); setPromptForPayment(null); }}>Sí, Registrar Pago</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
