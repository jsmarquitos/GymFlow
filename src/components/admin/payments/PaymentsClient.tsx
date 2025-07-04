
"use client";

import { useState, useMemo, useEffect } from "react";
import type { PaymentRecord, PaymentMethod, PaymentStatus, AdminMember, TransactionType, IncomeCategory } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlusCircle, Search, CalendarIcon, Download, FileText, FileSpreadsheet, Loader2 } from "lucide-react"; 
import { PaymentsTable } from "./PaymentsTable";
import { PaymentFormDialog } from "./PaymentFormDialog";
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
import { PAYMENT_METHODS, PAYMENT_STATUSES } from "@/lib/constants";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format, parseISO, isValid } from "date-fns";
import { es } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { usePayments } from "@/hooks/usePayments"; 
import { useMembers } from "@/hooks/useMembers";
import { useAccounting } from "@/hooks/useAccounting";   
import { useRouter, useSearchParams } from "next/navigation";


interface PaymentsClientProps {
  // Props removed as data comes from context
}

const formatCsvCell = (value: any): string => {
  if (value === null || value === undefined) {
    return '';
  }
  let strValue = String(value);
  if (strValue.includes(',') || strValue.includes('\n') || strValue.includes('"')) {
    strValue = strValue.replace(/"/g, '""');
    return `"${strValue}"`;
  }
  return strValue;
};

export function PaymentsClient({}: PaymentsClientProps) {
  const { payments, addPayment, updatePayment, deletePayment: deletePaymentFromContext, isLoading: isLoadingPayments } = usePayments();
  const { members, isLoading: isLoadingMembers, getMemberById } = useMembers();
  const { addAccountingEntry, deleteAccountingEntryByPaymentId, updateAccountingEntryByPaymentId } = useAccounting();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<PaymentRecord | null>(null);
  const [deletingPaymentId, setDeletingPaymentId] = useState<string | null>(null);

  const [filterMemberName, setFilterMemberName] = useState("");
  const [filterPaymentMethod, setFilterPaymentMethod] = useState<PaymentMethod | "all">("all");
  const [filterStatus, setFilterStatus] = useState<PaymentStatus | "all">("all");

  const [exportStartDate, setExportStartDate] = useState<Date | undefined>();
  const [exportEndDate, setExportEndDate] = useState<Date | undefined>();
  
  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;
  const [initialMemberInfo, setInitialMemberInfo] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    const newMemberId = searchParams.get('newMemberId');
    const newMemberName = searchParams.get('newMemberName');
    if (newMemberId && newMemberName) {
      setInitialMemberInfo({ id: newMemberId, name: decodeURIComponent(newMemberName) });
      setIsFormOpen(true);
      // The router.replace call is removed to prevent a race condition.
      // The URL parameters will persist until the user navigates away, which is acceptable.
    }
  }, [searchParams]);

  const handleAddPaymentSubmit = async (newPaymentData: Omit<PaymentRecord, 'id' | 'memberName'>) => {
    const member = getMemberById(newPaymentData.memberId);
    if (!member) {
      toast({ title: "Error", description: "No se encontró el miembro seleccionado.", variant: "destructive" });
      return;
    }
    
    const paymentWithMemberName = { ...newPaymentData, memberName: member.name };
    const addedPayment = await addPayment(paymentWithMemberName);

    if (addedPayment) {
        const accountingEntryData = {
            date: addedPayment.paymentDate, 
            type: 'Ingreso' as TransactionType,
            category: 'Cuota de Membresía' as IncomeCategory,
            description: `Pago cuota de ${addedPayment.memberName}`,
            amount: addedPayment.amount,
            memberId: addedPayment.memberId,
            memberName: addedPayment.memberName,
            relatedPaymentId: addedPayment.id,
            notes: `Registro automático por pago de cuota. ${addedPayment.notes || ''}`.trim(),
        };
        await addAccountingEntry(accountingEntryData);
        toast({ title: "Pago Registrado", description: `El pago para ${member.name} y su asiento contable han sido creados.` });
    }
    setInitialMemberInfo(null);
  };
  
  const handleUpdatePaymentSubmit = async (updatedPaymentData: PaymentRecord) => {
     const member = getMemberById(updatedPaymentData.memberId);
     if (!member) {
        toast({ title: "Error", description: "No se encontró el miembro original del pago.", variant: "destructive" });
        return;
     }
     const paymentWithDetails = {
      ...updatedPaymentData,
      memberName: member.name, 
     };
    await updatePayment(paymentWithDetails);
    await updateAccountingEntryByPaymentId(paymentWithDetails.id, {
        date: paymentWithDetails.paymentDate,
        amount: paymentWithDetails.amount,
        description: `Pago cuota de ${paymentWithDetails.memberName}`,
        notes: `Registro automático por pago de cuota. ${paymentWithDetails.notes || ''}`.trim(),
        memberId: paymentWithDetails.memberId,
        memberName: paymentWithDetails.memberName,
    });
    toast({ title: "Pago Actualizado", description: `El pago para ${member.name} y su asiento contable han sido actualizados.` });
  };

  const handleDeletePayment = async () => {
    if (deletingPaymentId) {
      const paymentToDelete = payments.find(p => p.id === deletingPaymentId);
      await deletePaymentFromContext(deletingPaymentId);
      await deleteAccountingEntryByPaymentId(deletingPaymentId); // Also delete accounting entry
      setDeletingPaymentId(null);
      if (paymentToDelete) {
        toast({ title: "Pago Eliminado", description: `El pago de ${paymentToDelete.memberName} y su asiento contable han sido eliminados.`, variant: "destructive" });
      }
    }
  };

  const openFormForEdit = (paymentItem: PaymentRecord) => {
    setInitialMemberInfo(null);
    setEditingPayment(paymentItem);
    setIsFormOpen(true);
  };
  
  const openFormForAdd = () => {
    setInitialMemberInfo(null);
    setEditingPayment(null);
    setIsFormOpen(true);
  };
  
  const openDeleteConfirm = (paymentId: string) => {
    setDeletingPaymentId(paymentId);
  };

  const enrichedPayments = useMemo(() => {
    return payments.map(p => ({
      ...p,
      memberName: getMemberById(p.memberId)?.name || p.memberName || "Desconocido",
    }));
  }, [payments, getMemberById]);


  const filteredPayments = useMemo(() => {
    return enrichedPayments.filter(payment => {
      const memberNameMatch = filterMemberName === "" || payment.memberName.toLowerCase().includes(filterMemberName.toLowerCase());
      const paymentMethodMatch = filterPaymentMethod === "all" || payment.paymentMethod === filterPaymentMethod;
      const statusMatch = filterStatus === "all" || payment.status === filterStatus;
      return memberNameMatch && paymentMethodMatch && statusMatch;
    });
  }, [enrichedPayments, filterMemberName, filterPaymentMethod, filterStatus]);
  
  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filterMemberName, filterPaymentMethod, filterStatus]);

  const totalPages = Math.ceil(filteredPayments.length / itemsPerPage);

  const paginatedPayments = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredPayments.slice(startIndex, endIndex);
  }, [filteredPayments, currentPage, itemsPerPage]);

  const goToNextPage = () => {
    setCurrentPage((prev) => Math.min(prev + 1, totalPages));
  };

  const goToPreviousPage = () => {
    setCurrentPage((prev) => Math.max(prev - 1, 1));
  };


  const getPaymentsForExport = (): PaymentRecord[] | null => {
    if (!exportStartDate || !exportEndDate) {
      toast({ title: "Rango de Fechas Requerido", description: "Por favor, selecciona una fecha de inicio y fin para exportar.", variant: "destructive" });
      return null;
    }
    if (exportEndDate < exportStartDate) {
      toast({ title: "Rango de Fechas Inválido", description: "La fecha de fin no puede ser anterior a la fecha de inicio.", variant: "destructive"});
      return null;
    }

    const paymentsToExport = enrichedPayments.filter(payment => {
      const paymentDate = parseISO(payment.paymentDate);
      if (!isValid(paymentDate)) return false;
      const startOfDay = new Date(exportStartDate.getFullYear(), exportStartDate.getMonth(), exportStartDate.getDate(), 0, 0, 0);
      const endOfDay = new Date(exportEndDate.getFullYear(), exportEndDate.getMonth(), exportEndDate.getDate(), 23, 59, 59);
      return paymentDate >= startOfDay && paymentDate <= endOfDay;
    });

    if (paymentsToExport.length === 0) {
      toast({ title: "Sin Datos para Exportar", description: "No se encontraron registros de pago en el rango de fechas seleccionado." });
      return null;
    }
    return paymentsToExport;
  };

  const handleExportCSV = () => {
    const paymentsToExport = getPaymentsForExport();
    if (!paymentsToExport) return;

    const csvHeader = ["ID Pago", "ID Miembro", "Nombre Miembro", "Fecha de Pago", "Monto", "Método de Pago", "Período Cubierto (Inicio)", "Período Cubierto (Fin)", "Estado", "Notas"].map(formatCsvCell).join(',') + '\n';
    const csvRows = paymentsToExport.map(p => [p.id, p.memberId, p.memberName, p.paymentDate, p.amount.toFixed(2), p.paymentMethod, p.coveredPeriodStart, p.coveredPeriodEnd, p.status, p.notes || ""].map(formatCsvCell).join(',')).join('\n');
    const csvString = csvHeader + csvRows;
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      const startDateFormatted = format(exportStartDate!, "yyyy-MM-dd");
      const endDateFormatted = format(exportEndDate!, "yyyy-MM-dd");
      link.setAttribute("href", url);
      link.setAttribute("download", `pagos_gymflow_${startDateFormatted}_a_${endDateFormatted}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast({ title: "Exportación CSV Iniciada", description: `Se ha iniciado la descarga de ${paymentsToExport.length} registros de pago.`});
    } else {
       toast({ title: "Error de Exportación CSV", description: "Tu navegador no soporta la descarga directa de archivos.", variant: "destructive"});
    }
  };

  const handleExportPDF = () => {
    const paymentsToExport = getPaymentsForExport();
    if (!paymentsToExport) return;
    toast({ title: "Exportación a PDF (Simulación)", description: `La exportación a PDF de ${paymentsToExport.length} registros está en desarrollo.`, duration: 5000 });
  };

  if (isLoadingPayments || isLoadingMembers) {
    return (
      <div className="flex justify-center items-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Cargando datos de pagos y miembros...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="p-4 border rounded-lg shadow-sm bg-card space-y-4">
        <h3 className="text-lg font-medium text-foreground">Exportar Registros de Pago</h3>
        <div className="flex flex-col xl:flex-row gap-4 items-center flex-wrap">
          <div className="flex flex-col sm:flex-row gap-4 w-full xl:w-auto">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant={"outline"} className={cn("w-full sm:w-auto justify-start text-left font-normal min-w-[200px] xl:min-w-[240px]", !exportStartDate && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />{exportStartDate ? format(exportStartDate, "PPP", { locale: es }) : <span>Fecha desde</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={exportStartDate} onSelect={setExportStartDate} initialFocus /></PopoverContent>
            </Popover>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant={"outline"} className={cn("w-full sm:w-auto justify-start text-left font-normal min-w-[200px] xl:min-w-[240px]", !exportEndDate && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />{exportEndDate ? format(exportEndDate, "PPP", { locale: es }) : <span>Fecha hasta</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={exportEndDate} onSelect={setExportEndDate} disabled={(date) => exportStartDate && date < exportStartDate} initialFocus /></PopoverContent>
            </Popover>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 flex-wrap w-full xl:w-auto">
            <Button onClick={handleExportCSV} className="w-full sm:w-auto bg-accent hover:bg-accent/90 text-accent-foreground">
              <FileSpreadsheet className="mr-2 h-4 w-4" /> Exportar a CSV (Excel)
            </Button>
            <Button onClick={handleExportPDF} variant="outline" className="w-full sm:w-auto">
              <FileText className="mr-2 h-4 w-4" /> Exportar a PDF
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row justify-between items-center gap-4 p-4 border rounded-lg shadow-sm bg-card">
        <div className="flex flex-col sm:flex-row gap-4 w-full lg:w-auto flex-wrap items-center">
          <div className="relative w-full sm:w-auto flex-grow sm:flex-grow-0">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input type="text" placeholder="Buscar por miembro..." value={filterMemberName} onChange={(e) => setFilterMemberName(e.target.value)} className="pl-8 w-full sm:w-[200px] lg:w-[250px]" />
          </div>
          <Select value={filterPaymentMethod} onValueChange={(value) => setFilterPaymentMethod(value as PaymentMethod | "all")}>
            <SelectTrigger className="w-full sm:w-auto sm:min-w-[170px] lg:min-w-[180px]"><SelectValue placeholder="Método de pago" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los Métodos</SelectItem>
              {PAYMENT_METHODS.map(method => (<SelectItem key={method} value={method}>{method}</SelectItem>))}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={(value) => setFilterStatus(value as PaymentStatus | "all")}>
            <SelectTrigger className="w-full sm:w-auto sm:min-w-[170px] lg:min-w-[180px]"><SelectValue placeholder="Estado del pago" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los Estados</SelectItem>
              {PAYMENT_STATUSES.map(status => (<SelectItem key={status} value={status}>{status}</SelectItem>))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={openFormForAdd} className="w-full lg:w-auto mt-4 lg:mt-0">
          <PlusCircle className="mr-2 h-4 w-4" /> Añadir Pago
        </Button>
      </div>
      
      <PaymentsTable 
        payments={paginatedPayments} 
        onEdit={openFormForEdit} 
        onDelete={openDeleteConfirm}
        currentPage={currentPage}
        totalPages={totalPages}
        goToNextPage={goToNextPage}
        goToPreviousPage={goToPreviousPage}
        totalPaymentsCount={filteredPayments.length}
        itemsPerPage={itemsPerPage}
      />

      <PaymentFormDialog 
        isOpen={isFormOpen} 
        onOpenChange={setIsFormOpen}
        paymentItem={editingPayment} 
        members={members} 
        onSubmit={editingPayment ? handleUpdatePaymentSubmit : handleAddPaymentSubmit}
        initialMemberInfo={initialMemberInfo}
      />

      <AlertDialog open={!!deletingPaymentId} onOpenChange={(isOpen) => !isOpen && setDeletingPaymentId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>¿Estás seguro?</AlertDialogTitle><AlertDialogDescription>Esta acción no se puede deshacer. Esto eliminará permanentemente el registro de pago y su asiento contable asociado.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel onClick={() => setDeletingPaymentId(null)}>Cancelar</AlertDialogCancel><AlertDialogAction onClick={handleDeletePayment} className="bg-destructive hover:bg-destructive/90">Eliminar</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

    
