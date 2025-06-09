
"use client";

import { useState, useMemo } from "react";
import type { PaymentRecord, AdminMember, PaymentMethod, PaymentStatus } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlusCircle, Search, CalendarIcon, Download, FileText, FileSpreadsheet } from "lucide-react";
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

interface PaymentsClientProps {
  initialPayments: PaymentRecord[];
  members: AdminMember[]; 
}

const formatCsvCell = (value: any): string => {
  if (value === null || value === undefined) {
    return '';
  }
  let strValue = String(value);
  if (strValue.includes(',') || strValue.includes('\n') || strValue.includes('"')) {
    strValue = strValue.replace(/"/g, '""'); // Escape double quotes
    return `"${strValue}"`;
  }
  return strValue;
};

export function PaymentsClient({ initialPayments, members }: PaymentsClientProps) {
  const [payments, setPayments] = useState<PaymentRecord[]>(initialPayments);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<PaymentRecord | null>(null);
  const [deletingPaymentId, setDeletingPaymentId] = useState<string | null>(null);

  const [filterMemberName, setFilterMemberName] = useState("");
  const [filterPaymentMethod, setFilterPaymentMethod] = useState<PaymentMethod | "all">("all");
  const [filterStatus, setFilterStatus] = useState<PaymentStatus | "all">("all");

  const [exportStartDate, setExportStartDate] = useState<Date | undefined>();
  const [exportEndDate, setExportEndDate] = useState<Date | undefined>();
  const { toast } = useToast();

  const handleAddPayment = (newPayment: Omit<PaymentRecord, 'id' | 'memberName'>) => {
    const member = members.find(m => m.id === newPayment.memberId);
    const paymentWithDetails: PaymentRecord = {
      ...newPayment,
      id: `pay_${Date.now()}`,
      memberName: member ? member.name : "Desconocido",
    };
    setPayments(prev => [paymentWithDetails, ...prev].sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime()));
  };
  
  const handleUpdatePayment = (updatedPayment: PaymentRecord) => {
     const member = members.find(m => m.id === updatedPayment.memberId);
     const paymentWithDetails = {
      ...updatedPayment,
      memberName: member ? member.name : updatedPayment.memberName, 
     };
    setPayments(prev => prev.map(p => p.id === paymentWithDetails.id ? paymentWithDetails : p).sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime()));
  };

  const handleDeletePayment = () => {
    if (deletingPaymentId) {
      setPayments(prev => prev.filter(p => p.id !== deletingPaymentId));
      setDeletingPaymentId(null);
    }
  };

  const openFormForEdit = (paymentItem: PaymentRecord) => {
    setEditingPayment(paymentItem);
    setIsFormOpen(true);
  };

  const openFormForAdd = () => {
    setEditingPayment(null);
    setIsFormOpen(true);
  };
  
  const openDeleteConfirm = (paymentId: string) => {
    setDeletingPaymentId(paymentId);
  };

  const filteredPayments = useMemo(() => {
    return payments.filter(payment => {
      const memberNameMatch = filterMemberName === "" || payment.memberName.toLowerCase().includes(filterMemberName.toLowerCase());
      const paymentMethodMatch = filterPaymentMethod === "all" || payment.paymentMethod === filterPaymentMethod;
      const statusMatch = filterStatus === "all" || payment.status === filterStatus;
      return memberNameMatch && paymentMethodMatch && statusMatch;
    });
  }, [payments, filterMemberName, filterPaymentMethod, filterStatus]);

  const getPaymentsForExport = (): PaymentRecord[] | null => {
    if (!exportStartDate || !exportEndDate) {
      toast({
        title: "Rango de Fechas Requerido",
        description: "Por favor, selecciona una fecha de inicio y fin para exportar.",
        variant: "destructive",
      });
      return null;
    }
    if (exportEndDate < exportStartDate) {
      toast({
        title: "Rango de Fechas Inválido",
        description: "La fecha de fin no puede ser anterior a la fecha de inicio.",
        variant: "destructive",
      });
      return null;
    }

    const paymentsToExport = payments.filter(payment => {
      const paymentDate = parseISO(payment.paymentDate);
      if (!isValid(paymentDate)) return false;
      const startOfDay = new Date(exportStartDate.getFullYear(), exportStartDate.getMonth(), exportStartDate.getDate(), 0, 0, 0);
      const endOfDay = new Date(exportEndDate.getFullYear(), exportEndDate.getMonth(), exportEndDate.getDate(), 23, 59, 59);
      return paymentDate >= startOfDay && paymentDate <= endOfDay;
    });

    if (paymentsToExport.length === 0) {
      toast({
        title: "Sin Datos para Exportar",
        description: "No se encontraron registros de pago en el rango de fechas seleccionado.",
      });
      return null;
    }
    return paymentsToExport;
  };

  const handleExportCSV = () => {
    const paymentsToExport = getPaymentsForExport();
    if (!paymentsToExport) return;

    const csvHeader = [
      "ID Pago", "ID Miembro", "Nombre Miembro", "Fecha de Pago", "Monto", 
      "Método de Pago", "Período Cubierto (Inicio)", "Período Cubierto (Fin)", 
      "Estado", "Notas"
    ].map(formatCsvCell).join(',') + '\n';

    const csvRows = paymentsToExport.map(p => [
      p.id,
      p.memberId,
      p.memberName,
      p.paymentDate,
      p.amount.toFixed(2),
      p.paymentMethod,
      p.coveredPeriodStart,
      p.coveredPeriodEnd,
      p.status,
      p.notes || ""
    ].map(formatCsvCell).join(',')).join('\n');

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
      toast({
        title: "Exportación CSV Iniciada",
        description: `Se ha iniciado la descarga de ${paymentsToExport.length} registros de pago.`,
      });
    } else {
       toast({
        title: "Error de Exportación CSV",
        description: "Tu navegador no soporta la descarga directa de archivos. Intenta con otro navegador.",
        variant: "destructive",
      });
    }
  };

  const handleExportPDF = () => {
    const paymentsToExport = getPaymentsForExport();
    if (!paymentsToExport) return;

    toast({
      title: "Exportación a PDF (Simulación)",
      description: `La exportación a PDF de ${paymentsToExport.length} registros está en desarrollo. En un sistema completo, aquí se generaría el archivo PDF.`,
      duration: 5000,
    });
  };


  return (
    <div className="space-y-6">
      {/* Filtros existentes y botón Añadir Pago */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 p-4 border rounded-lg shadow-sm bg-card">
        <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto flex-wrap">
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Buscar por miembro..."
              value={filterMemberName}
              onChange={(e) => setFilterMemberName(e.target.value)}
              className="pl-8 w-full sm:w-[200px] lg:w-[250px]"
            />
          </div>
          <Select value={filterPaymentMethod} onValueChange={(value) => setFilterPaymentMethod(value as PaymentMethod | "all")}>
            <SelectTrigger className="w-full sm:w-[170px] lg:w-[180px]">
              <SelectValue placeholder="Método de pago" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los Métodos</SelectItem>
              {PAYMENT_METHODS.map(method => (
                <SelectItem key={method} value={method}>{method}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={(value) => setFilterStatus(value as PaymentStatus | "all")}>
            <SelectTrigger className="w-full sm:w-[170px] lg:w-[180px]">
              <SelectValue placeholder="Estado del pago" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los Estados</SelectItem>
              {PAYMENT_STATUSES.map(status => (
                <SelectItem key={status} value={status}>{status}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={openFormForAdd} className="w-full sm:w-auto mt-2 sm:mt-0">
          <PlusCircle className="mr-2 h-4 w-4" />
          Añadir Pago
        </Button>
      </div>

      {/* Sección de Exportación */}
      <div className="p-4 border rounded-lg shadow-sm bg-card space-y-4">
        <h3 className="text-lg font-medium text-foreground">Exportar Registros de Pago</h3>
        <div className="flex flex-col md:flex-row gap-4 items-center flex-wrap">
          <div className="w-full md:w-auto">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant={"outline"}
                  className={cn(
                    "w-full md:w-[240px] justify-start text-left font-normal",
                    !exportStartDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {exportStartDate ? format(exportStartDate, "PPP", { locale: es }) : <span>Fecha desde</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={exportStartDate}
                  onSelect={setExportStartDate}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
          <div className="w-full md:w-auto">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant={"outline"}
                  className={cn(
                    "w-full md:w-[240px] justify-start text-left font-normal",
                    !exportEndDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {exportEndDate ? format(exportEndDate, "PPP", { locale: es }) : <span>Fecha hasta</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={exportEndDate}
                  onSelect={setExportEndDate}
                  disabled={(date) => exportStartDate && date < exportStartDate}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button onClick={handleExportCSV} className="w-full sm:w-auto bg-accent hover:bg-accent/90 text-accent-foreground">
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Exportar a CSV (Excel)
            </Button>
            <Button onClick={handleExportPDF} variant="outline" className="w-full sm:w-auto">
              <FileText className="mr-2 h-4 w-4" />
              Exportar a PDF
            </Button>
          </div>
        </div>
      </div>
      
      <PaymentsTable
        payments={filteredPayments}
        onEdit={openFormForEdit}
        onDelete={openDeleteConfirm}
      />

      <PaymentFormDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        paymentItem={editingPayment}
        members={members}
        onSubmit={editingPayment ? handleUpdatePayment : handleAddPayment}
      />

      <AlertDialog open={!!deletingPaymentId} onOpenChange={(isOpen) => !isOpen && setDeletingPaymentId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Esto eliminará permanentemente el registro de pago.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeletingPaymentId(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeletePayment} className="bg-destructive hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

