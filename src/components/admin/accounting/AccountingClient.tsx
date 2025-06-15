
"use client";

import { useState, useMemo, useEffect } from "react";
import type { AccountingEntry, TransactionType } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlusCircle, Search, CalendarIcon, Loader2, TrendingUp, TrendingDown, Landmark, UploadCloud } from "lucide-react"; 
import { AccountingTable } from "./AccountingTable";
import { AccountingFormDialog } from "./AccountingFormDialog";
import { ImportAccountingPdfDialog } from "./ImportAccountingPdfDialog"; // Import new dialog
import { AccountingSummaryCard } from "./AccountingSummaryCard";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format, parseISO, isValid, startOfMonth, endOfMonth } from "date-fns";
import { es } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { useAccounting } from "@/hooks/useAccounting"; 
import { useMembers } from "@/hooks/useMembers"; 

export function AccountingClient() {
  const { entries, addAccountingEntry, updateAccountingEntry, deleteAccountingEntry, isLoading: isLoadingAccounting } = useAccounting();
  const { members, isLoading: isLoadingMembers } = useMembers(); 
  const { toast } = useToast();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isPdfImportDialogOpen, setIsPdfImportDialogOpen] = useState(false); // State for PDF import dialog
  const [editingEntry, setEditingEntry] = useState<AccountingEntry | null>(null);
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);

  const [filterDescription, setFilterDescription] = useState("");
  const [filterType, setFilterType] = useState<TransactionType | "all">("all");
  const [filterDateStart, setFilterDateStart] = useState<Date | undefined>(startOfMonth(new Date()));
  const [filterDateEnd, setFilterDateEnd] = useState<Date | undefined>(endOfMonth(new Date()));
  
  const handleAddEntrySubmit = async (newEntryData: Omit<AccountingEntry, 'id' | 'memberName' | 'relatedPaymentId'>) => {
    let memberName: string | null = null;
    if (newEntryData.memberId && newEntryData.category === "Cuota de Membresía") {
        const member = members.find(m => m.id === newEntryData.memberId);
        memberName = member ? member.name : "Desconocido";
    }
    const entryWithDetails: Omit<AccountingEntry, 'id' | 'relatedPaymentId'> = {
      ...newEntryData,
      memberName: memberName,
    };
    await addAccountingEntry(entryWithDetails);
    toast({ title: "Movimiento Añadido", description: `El movimiento "${newEntryData.description}" ha sido registrado.` });
  };
  
  const handleUpdateEntrySubmit = async (updatedEntryData: AccountingEntry) => {
    let memberName: string | null = updatedEntryData.memberName || null;
    if (updatedEntryData.memberId && updatedEntryData.category === "Cuota de Membresía" && !updatedEntryData.memberName) {
        const member = members.find(m => m.id === updatedEntryData.memberId);
        memberName = member ? member.name : "Desconocido";
    }
    const entryWithDetails = { ...updatedEntryData, memberName };
    await updateAccountingEntry(entryWithDetails);
    toast({ title: "Movimiento Actualizado", description: `El movimiento "${updatedEntryData.description}" ha sido actualizado.` });
  };

  const handleDeleteEntry = async () => {
    if (deletingEntryId) {
      const entryToDelete = entries.find(e => e.id === deletingEntryId);
      await deleteAccountingEntry(deletingEntryId);
      setDeletingEntryId(null);
      if (entryToDelete) {
        toast({ title: "Movimiento Eliminado", description: `El movimiento "${entryToDelete.description}" ha sido eliminado.`, variant: "destructive" });
      }
    }
  };

  const openFormForEdit = (entry: AccountingEntry) => {
    setEditingEntry(entry);
    setIsFormOpen(true);
  };

  const openFormForAdd = () => {
    setEditingEntry(null);
    setIsFormOpen(true);
  };
  
  const openDeleteConfirm = (entryId: string) => {
    setDeletingEntryId(entryId);
  };

  const handlePdfImportSubmit = async (importedEntryData: Omit<AccountingEntry, 'id' | 'memberName' | 'relatedPaymentId'>) => {
    // Here, memberName and relatedPaymentId might not be relevant for PDF imports directly
    // unless the AI can extract them or they are manually added.
    // For now, we assume the PDF data is sufficient.
    await addAccountingEntry(importedEntryData);
    toast({ title: "Movimiento Importado desde PDF", description: `El movimiento "${importedEntryData.description}" ha sido registrado.` });
    setIsPdfImportDialogOpen(false); // Close dialog after import
  };


  const enrichedEntries = useMemo(() => {
    return entries.map(e => ({
      ...e,
      memberName: e.memberId ? (members.find(m => m.id === e.memberId)?.name || e.memberName || "Miembro Desconocido") : e.memberName,
    }));
  }, [entries, members]);

  const filteredAndDateRangedEntries = useMemo(() => {
    return enrichedEntries.filter(entry => {
      const descriptionMatch = filterDescription === "" || 
        entry.description.toLowerCase().includes(filterDescription.toLowerCase()) ||
        (entry.category && entry.category.toLowerCase().includes(filterDescription.toLowerCase())) ||
        (entry.supplier && entry.supplier.toLowerCase().includes(filterDescription.toLowerCase())) ||
        (entry.memberName && entry.memberName.toLowerCase().includes(filterDescription.toLowerCase()));
      
      const typeMatch = filterType === "all" || entry.type === filterType;
      
      let dateMatch = true;
      if (filterDateStart && filterDateEnd) {
        const entryDate = parseISO(entry.date);
        if (isValid(entryDate)) {
          const start = new Date(filterDateStart.getFullYear(), filterDateStart.getMonth(), filterDateStart.getDate(), 0, 0, 0);
          const end = new Date(filterDateEnd.getFullYear(), filterDateEnd.getMonth(), filterDateEnd.getDate(), 23, 59, 59);
          dateMatch = entryDate >= start && entryDate <= end;
        } else {
          dateMatch = false; // Invalid date in entry, exclude
        }
      } else if (filterDateStart) {
        const entryDate = parseISO(entry.date);
        if (isValid(entryDate)) {
           const start = new Date(filterDateStart.getFullYear(), filterDateStart.getMonth(), filterDateStart.getDate(), 0, 0, 0);
           dateMatch = entryDate >= start;
        } else {
          dateMatch = false;
        }
      } else if (filterDateEnd) {
         const entryDate = parseISO(entry.date);
         if (isValid(entryDate)) {
            const end = new Date(filterDateEnd.getFullYear(), filterDateEnd.getMonth(), filterDateEnd.getDate(), 23, 59, 59);
            dateMatch = entryDate <= end;
         } else {
           dateMatch = false;
         }
      }
      return descriptionMatch && typeMatch && dateMatch;
    });
  }, [enrichedEntries, filterDescription, filterType, filterDateStart, filterDateEnd]);

  const summary = useMemo(() => {
    const totalIngresos = filteredAndDateRangedEntries
      .filter(e => e.type === "Ingreso")
      .reduce((sum, e) => sum + e.amount, 0);
    const totalGastos = filteredAndDateRangedEntries
      .filter(e => e.type === "Gasto")
      .reduce((sum, e) => sum + e.amount, 0);
    return {
      totalIngresos,
      totalGastos,
      saldo: totalIngresos - totalGastos,
    };
  }, [filteredAndDateRangedEntries]);

  if (isLoadingAccounting || isLoadingMembers) {
    return (
      <div className="flex justify-center items-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Cargando datos contables...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <AccountingSummaryCard title="Total Ingresos" value={summary.totalIngresos} icon={TrendingUp} colorClass="text-green-600 dark:text-green-400" isLoading={isLoadingAccounting}/>
        <AccountingSummaryCard title="Total Gastos" value={summary.totalGastos} icon={TrendingDown} colorClass="text-red-600 dark:text-red-400" isLoading={isLoadingAccounting}/>
        <AccountingSummaryCard title="Saldo Actual" value={summary.saldo} icon={Landmark} colorClass={summary.saldo >= 0 ? "text-blue-600 dark:text-blue-400" : "text-orange-600 dark:text-orange-400"} isLoading={isLoadingAccounting}/>
      </div>

      <div className="flex flex-col lg:flex-row justify-between items-center gap-4 p-4 border rounded-lg shadow-sm bg-card">
        <div className="flex flex-col sm:flex-row gap-4 w-full lg:w-auto flex-wrap items-center">
          <div className="relative w-full sm:w-auto flex-grow sm:flex-grow-0">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input type="text" placeholder="Buscar descripción, categoría, proveedor..." value={filterDescription} onChange={(e) => setFilterDescription(e.target.value)} className="pl-8 w-full sm:min-w-[200px] lg:min-w-[280px]" />
          </div>
          <Select value={filterType} onValueChange={(value) => setFilterType(value as TransactionType | "all")}>
            <SelectTrigger className="w-full sm:w-auto sm:min-w-[150px]"><SelectValue placeholder="Tipo" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los Tipos</SelectItem>
              <SelectItem value="Ingreso">Ingreso</SelectItem>
              <SelectItem value="Gasto">Gasto</SelectItem>
            </SelectContent>
          </Select>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant={"outline"} className={cn("w-full sm:w-auto justify-start text-left font-normal min-w-[200px]", !filterDateStart && "text-muted-foreground")}>
                <CalendarIcon className="mr-2 h-4 w-4" />{filterDateStart ? format(filterDateStart, "dd/MM/yy") : <span>Fecha Desde</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={filterDateStart} onSelect={setFilterDateStart} initialFocus /></PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant={"outline"} className={cn("w-full sm:w-auto justify-start text-left font-normal min-w-[200px]", !filterDateEnd && "text-muted-foreground")}>
                <CalendarIcon className="mr-2 h-4 w-4" />{filterDateEnd ? format(filterDateEnd, "dd/MM/yy") : <span>Fecha Hasta</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={filterDateEnd} onSelect={setFilterDateEnd} disabled={(date) => filterDateStart && date < filterDateStart} initialFocus /></PopoverContent>
          </Popover>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto mt-4 lg:mt-0">
          <Button onClick={() => setIsPdfImportDialogOpen(true)} variant="outline" className="w-full sm:w-auto">
            <UploadCloud className="mr-2 h-4 w-4" /> Importar desde PDF
          </Button>
          <Button onClick={openFormForAdd} className="w-full sm:w-auto">
            <PlusCircle className="mr-2 h-4 w-4" /> Añadir Movimiento
          </Button>
        </div>
      </div>
      
      <AccountingTable entries={filteredAndDateRangedEntries} onEdit={openFormForEdit} onDelete={openDeleteConfirm} isLoading={isLoadingAccounting} />

      <AccountingFormDialog 
        isOpen={isFormOpen} 
        onOpenChange={setIsFormOpen} 
        entry={editingEntry} 
        onSubmit={editingEntry ? handleUpdateEntrySubmit : handleAddEntrySubmit}
      />

      <ImportAccountingPdfDialog
        isOpen={isPdfImportDialogOpen}
        onOpenChange={setIsPdfImportDialogOpen}
        onSubmit={handlePdfImportSubmit}
      />

      <AlertDialog open={!!deletingEntryId} onOpenChange={(isOpen) => !isOpen && setDeletingEntryId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>¿Estás seguro?</AlertDialogTitle><AlertDialogDescription>Esta acción no se puede deshacer. Esto eliminará permanentemente el movimiento contable.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel onClick={() => setDeletingEntryId(null)}>Cancelar</AlertDialogCancel><AlertDialogAction onClick={handleDeleteEntry} className="bg-destructive hover:bg-destructive/90">Eliminar</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
