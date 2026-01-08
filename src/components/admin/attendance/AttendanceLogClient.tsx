
"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import type { CheckinLogEntry } from "@/types";
import { AttendanceLogTable } from "./AttendanceLogTable";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Trash2, Loader2, CalendarIcon, FileSpreadsheet, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { db } from '@/lib/firebaseConfig';
import { collection, query, orderBy, limit as firestoreLimit, onSnapshot, getDocs, writeBatch, where } from 'firebase/firestore';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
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
import { format, parseISO, isValid } from "date-fns";
import { es } from "date-fns/locale";

const CHECKIN_LOGS_COLLECTION = 'checkinLogs';
const LOGS_FETCH_LIMIT = 500;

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

export function AttendanceLogClient() {
  const [logs, setLogs] = useState<CheckinLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterDateStart, setFilterDateStart] = useState<Date | undefined>();
  const [filterDateEnd, setFilterDateEnd] = useState<Date | undefined>();
  const { toast } = useToast();

  useEffect(() => {
    setIsLoading(true);
    if (!db) {
      toast({
        title: "Error de Configuración",
        description: "Firestore no está inicializado. No se pueden cargar los registros.",
        variant: "destructive",
      });
      setLogs([]);
      setIsLoading(false);
      return;
    }

    const logsCollectionRef = collection(db, CHECKIN_LOGS_COLLECTION);
    let logsQuery;

    if (searchTerm.trim() === "") {
      // Fetch latest logs for initial view when search is empty
      logsQuery = query(logsCollectionRef, orderBy("timestamp", "desc"), firestoreLimit(LOGS_FETCH_LIMIT));
    } else {
      // If there's a search term, query based on DNI first, without limit.
      // This is the key change to search the entire history.
      const isDni = /^\d+$/.test(searchTerm.trim());
      if (isDni) {
         logsQuery = query(logsCollectionRef, where("dniSearched", "==", searchTerm.trim()), orderBy("timestamp", "desc"));
      } else {
        // Fallback for non-DNI search (will be less efficient and may require indexes for names)
        // For now, we revert to loading the latest and filtering on client for names.
        logsQuery = query(logsCollectionRef, orderBy("timestamp", "desc"), firestoreLimit(LOGS_FETCH_LIMIT * 5)); // Load more for text search
      }
    }

    const unsubscribe = onSnapshot(logsQuery, 
      (querySnapshot) => {
        const fetchedLogs = querySnapshot.docs.map(doc => doc.data() as CheckinLogEntry);
        setLogs(fetchedLogs);
        setIsLoading(false);
      },
      (error) => {
        console.error("Error obteniendo registros de check-in en tiempo real desde Firestore", error);
        toast({
          title: "Error de Permisos o de Consulta",
          description: "No se pudieron cargar los registros. Revisa los permisos e índices de la base de datos.",
          variant: "destructive",
        });
        setLogs([]);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [toast, searchTerm]); // Re-run the effect when searchTerm changes

  const handleDeleteAllLogs = async () => {
    if (!db) {
        toast({ title: "Error", description: "Firestore no está inicializado.", variant: "destructive" });
        return;
    }
    
    setIsDeleting(true);
    
    try {
        const logsCollectionRef = collection(db, CHECKIN_LOGS_COLLECTION);
        const querySnapshot = await getDocs(logsCollectionRef);
        
        if (querySnapshot.empty) {
            toast({ title: "Información", description: "No hay registros para eliminar." });
            setIsDeleting(false);
            setIsDeleteDialogOpen(false);
            return;
        }

        // Firestore write batches are limited to 500 operations.
        // We need to process the deletion in chunks.
        let deletedCount = 0;
        for (let i = 0; i < querySnapshot.docs.length; i += 500) {
            const batch = writeBatch(db);
            const chunk = querySnapshot.docs.slice(i, i + 500);
            chunk.forEach((doc) => {
                batch.delete(doc.ref);
            });
            await batch.commit();
            deletedCount += chunk.length;
        }

        toast({ title: "Éxito", description: `Se han eliminado ${deletedCount} registros de asistencia.` });
        
    } catch (error: any) { 
        console.error("Error al eliminar todos los registros:", error);
        toast({
            title: "Error al Eliminar",
            description: `Ocurrió un error: ${error.message || 'Error desconocido'}. Es posible que se requieran permisos adicionales.`,
            variant: "destructive",
        });
    } finally {
        setIsDeleting(false);
        setIsDeleteDialogOpen(false);
    }
  };

  const filteredLogs = useMemo(() => {
    // If search term is a DNI, the query already filtered. We just apply date filters.
    // If search term is text, we need to filter by text AND date.
    return logs.filter(log => {
      // Text search filter (only applies if the query didn't handle it)
      let searchTermMatch = true;
      const isDni = /^\d+$/.test(searchTerm.trim());
      if (searchTerm.trim() && !isDni) { // Apply text filter only for non-DNI searches
        const lowercasedSearchTerm = searchTerm.toLowerCase();
        searchTermMatch = 
          (log.memberName && log.memberName.toLowerCase().includes(lowercasedSearchTerm)) ||
          log.messageShown.toLowerCase().includes(lowercasedSearchTerm);
      }
      
      // Date range filter
      let dateMatch = true;
      try {
        const logDate = parseISO(log.timestamp);
        if (!isValid(logDate)) {
          dateMatch = false; 
        } else {
            if (filterDateStart) {
              const start = new Date(filterDateStart.getFullYear(), filterDateStart.getMonth(), filterDateStart.getDate(), 0, 0, 0);
              if (logDate < start) dateMatch = false;
            }
            if (filterDateEnd && dateMatch) {
              const end = new Date(filterDateEnd.getFullYear(), filterDateEnd.getMonth(), filterDateEnd.getDate(), 23, 59, 59);
              if (logDate > end) dateMatch = false;
            }
        }
      } catch (e) {
          dateMatch = false; 
      }
      
      return searchTermMatch && dateMatch;
    });
  }, [logs, searchTerm, filterDateStart, filterDateEnd]);
  
  const getLogsForExport = (): CheckinLogEntry[] | null => {
    if (filteredLogs.length === 0) {
      toast({ title: "Sin Datos para Exportar", description: "No hay registros que coincidan con los filtros actuales para exportar." });
      return null;
    }
    return filteredLogs;
  };

  const handleExportCSV = () => {
    const logsToExport = getLogsForExport();
    if (!logsToExport) return;

    const csvHeader = ["ID Log", "Timestamp", "DNI Buscado", "ID Miembro", "Nombre Miembro", "Estado", "Mensaje"].map(formatCsvCell).join(',') + '\n';
    const csvRows = logsToExport.map(l => [l.logId, l.timestamp, l.dniSearched, l.memberId || "", l.memberName || "", l.statusShown, l.messageShown].map(formatCsvCell).join(',')).join('\n');
    const csvString = csvHeader + csvRows;
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      const dateSuffix = format(new Date(), "yyyy-MM-dd");
      const fileName = searchTerm ? `asistencias_${searchTerm}_${dateSuffix}.csv` : `asistencias_${dateSuffix}.csv`;
      link.setAttribute("href", url);
      link.setAttribute("download", fileName);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast({ title: "Exportación CSV Iniciada", description: `Se ha iniciado la descarga de ${logsToExport.length} registros.`});
    } else {
       toast({ title: "Error de Exportación CSV", description: "Tu navegador no soporta la descarga directa de archivos.", variant: "destructive"});
    }
  };

  const handleExportPDF = () => {
    const logsToExport = getLogsForExport();
    if (!logsToExport) return;
    
    const doc = new jsPDF();
    const tableColumns = ["Fecha y Hora", "DNI", "Miembro", "Estado", "Mensaje"];
    const tableRows: any[][] = [];

    logsToExport.forEach(log => {
      const logData = [
        format(parseISO(log.timestamp), "dd/MM/yyyy HH:mm:ss"),
        log.dniSearched,
        log.memberName || 'N/A',
        log.statusShown,
        log.messageShown,
      ];
      tableRows.push(logData);
    });

    const dateSuffix = format(new Date(), "dd 'de' MMMM, yyyy", { locale: es });
    const memberName = searchTerm && /^\d+$/.test(searchTerm) === false ? searchTerm : (filteredLogs[0]?.memberName || "");
    const title = memberName ? `Reporte de Asistencias para: ${memberName}` : "Reporte de Asistencias";

    doc.setFontSize(18);
    doc.text(title, 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);
    const dateRange = (filterDateStart && filterDateEnd)
      ? `Período: ${format(filterDateStart, 'dd/MM/yy')} - ${format(filterDateEnd, 'dd/MM/yy')}`
      : `Generado el: ${dateSuffix}`;
    doc.text(dateRange, 14, 28);

    autoTable(doc, {
      startY: 32,
      head: [tableColumns],
      body: tableRows,
      theme: 'grid',
      headStyles: { fillColor: [35, 39, 42] }, // Dark header
      didDrawPage: function (data) {
        // Footer
        const str = "Página " + (doc.internal as any).getNumberOfPages();
        doc.setFontSize(10);
        doc.text(str, data.settings.margin.left, doc.internal.pageSize.height - 10);
      },
    });

    const fileName = searchTerm ? `asistencias_${searchTerm.replace(/\s+/g, '_')}_${format(new Date(), "yyyy-MM-dd")}.pdf` : `asistencias_${format(new Date(), "yyyy-MM-dd")}.pdf`;
    doc.save(fileName);
    toast({ title: "Exportación a PDF Iniciada", description: `Se ha iniciado la descarga de ${logsToExport.length} registros.` });
  };


  return (
    <>
      <div className="space-y-8">
        <div className="flex flex-col xl:flex-row justify-between items-center gap-4 p-4 border rounded-lg shadow-sm bg-card">
          <div className="flex flex-col sm:flex-row gap-4 w-full xl:w-auto flex-grow flex-wrap items-center">
            <div className="relative flex-grow sm:flex-grow-0 sm:w-auto">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Buscar por DNI o nombre..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 w-full sm:min-w-[250px]"
              />
            </div>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant={"outline"} className={cn("w-full sm:w-auto justify-start text-left font-normal min-w-[200px]", !filterDateStart && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />{filterDateStart ? format(filterDateStart, "dd/MM/yy") : <span>Filtrar Desde</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={filterDateStart} onSelect={setFilterDateStart} initialFocus /></PopoverContent>
            </Popover>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant={"outline"} className={cn("w-full sm:w-auto justify-start text-left font-normal min-w-[200px]", !filterDateEnd && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />{filterDateEnd ? format(filterDateEnd, "dd/MM/yy") : <span>Filtrar Hasta</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={filterDateEnd} onSelect={setFilterDateEnd} disabled={(date) => filterDateStart && date < filterDateStart} initialFocus /></PopoverContent>
            </Popover>
             <div className="flex flex-col sm:flex-row gap-2 flex-wrap w-full xl:w-auto">
              <Button onClick={handleExportCSV} variant="outline" size="sm" className="w-full sm:w-auto">
                <FileSpreadsheet className="mr-2 h-4 w-4" /> Exportar a CSV
              </Button>
              <Button onClick={handleExportPDF} variant="outline" size="sm" className="w-full sm:w-auto">
                <FileText className="mr-2 h-4 w-4" /> Exportar a PDF
              </Button>
            </div>
          </div>
          <Button
            variant="destructive"
            onClick={() => setIsDeleteDialogOpen(true)}
            disabled={isLoading || logs.length === 0}
            className="w-full xl:w-auto mt-4 xl:mt-0"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Eliminar Todos los Registros
          </Button>
        </div>
        <div className="space-y-4">
          <AttendanceLogTable logs={filteredLogs} isLoading={isLoading} searchTerm={searchTerm} />
        </div>
      </div>
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Esto eliminará permanentemente
              todos los registros de check-in de la base de datos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAllLogs}
              disabled={isDeleting}
              className="bg-destructive hover:bg-destructive/90"
            >
              {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Sí, eliminar todo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
