
"use client";

import { useState, useMemo } from "react";
import type { PaymentRecord, AdminMember, PaymentMethod, PaymentStatus } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlusCircle, Search, CalendarIcon, Download } from "lucide-react";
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

  const handleExport = () => {
    if (!exportStartDate || !exportEndDate) {
      toast({
        title: "Rango de Fechas Requerido",
        description: "Por favor, selecciona una fecha de inicio y fin para exportar.",
        variant: "destructive",
      });
      return;
    }
    if (exportEndDate < exportStartDate) {
      toast({
        title: "Rango de Fechas Inválido",
        description: "La fecha de fin no puede ser anterior a la fecha de inicio.",
        variant: "destructive",
      });
      return;
    }

    const paymentsToExport = payments.filter(payment => {
      // Ensure payment.paymentDate is a valid date string before parsing
      const paymentDate = parseISO(payment.paymentDate);
      if (!isValid(paymentDate)) return false;

      return paymentDate >= exportStartDate && paymentDate <= exportEndDate;
    });

    toast({
      title: "Exportación Simulada",
      description: `Se exportarían ${paymentsToExport.length} registros de pago. La generación real de archivos (Excel/PDF) es una funcionalidad avanzada.`,
    });
    // En una implementación real, aquí llamarías a una función para generar el archivo.
    // console.log("Pagos a exportar:", paymentsToExport);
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
        <div className="flex flex-col md:flex-row gap-4 items-center">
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
          <Button onClick={handleExport} className="w-full md:w-auto bg-accent hover:bg-accent/90 text-accent-foreground">
            <Download className="mr-2 h-4 w-4" />
            Exportar
          </Button>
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

