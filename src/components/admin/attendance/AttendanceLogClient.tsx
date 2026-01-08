
"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import type { CheckinLogEntry, SecurityRuleContext } from "@/types";
import { AttendanceLogTable } from "./AttendanceLogTable";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Trash2, Loader2, CalendarIcon, FileText, FileSpreadsheet } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { db } from '@/lib/firebaseConfig';
import { collection, query, orderBy, limit as firestoreLimit, onSnapshot, getDocs, writeBatch, where } from 'firebase/firestore';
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
import { FirestorePermissionError } from "@/firebase/errors";
import { errorEmitter } from "@/firebase/error-emitter";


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
  const [exportStartDate, setExportStartDate] = useState<Date | undefined>();
  const [exportEndDate, setExportEndDate] = useState<Date | undefined>();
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

    if (searchTerm.trim() !== "" && searchTerm.trim().match(/^\d{6,8}$/)) {
      // If search term is a DNI, query specifically for it, ordering by timestamp.
      logsQuery = query(logsCollectionRef, where("dniSearched", "==", searchTerm.trim()), orderBy("timestamp", "desc"));
    } else {
      // Otherwise, get the most recent logs (or all if searching by name client-side).
      // We load all for client-side name search to ensure we can find anyone.
      logsQuery = query(logsCollectionRef, orderBy("timestamp", "desc"));
    }


    const unsubscribe = onSnapshot(logsQuery, 
      (querySnapshot) => {
        const fetchedLogs = querySnapshot.docs.map(doc => doc.data() as CheckinLogEntry);
        setLogs(fetchedLogs);
        setIsLoading(false);
      },
      (error) => {
        console.error("Error obteniendo registros de check-in en tiempo real desde Firestore", error);
        
        const permissionError = new FirestorePermissionError({
          path: logsCollectionRef.path,
          operation: 'list',
        } satisfies SecurityRuleContext);
        errorEmitter.emit('permission-error', permissionError);

        setLogs([]);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [toast, searchTerm]);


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

        const batch = writeBatch(db);
        querySnapshot.docs.forEach((doc) => {
            batch.delete(doc.ref);
        });

        await batch.commit();
        toast({ title: "Éxito", description: `Se han eliminado ${querySnapshot.size} registros de asistencia.` });
        
    } catch (error) { 
        console.error("Error obteniendo documentos para eliminar:", error);
        const permissionError = new FirestorePermissionError({
            path: CHECKIN_LOGS_COLLECTION,
            operation: 'list',
        } satisfies SecurityRuleContext);
        errorEmitter.emit('permission-error', permissionError);
    } finally {
        setIsDeleting(false);
        setIsDeleteDialogOpen(false);
    }
  };

  const filteredLogs = useMemo(() => {
    let logsToFilter = logs;
    const lowercasedSearchTerm = searchTerm.toLowerCase();

    // DNI search is handled by Firestore query, but name search is client-side
    if (searchTerm.trim() && !searchTerm.trim().match(/^\d{6,8}$/)) {
        logsToFilter = logs.filter(log =>
            (log.memberName && log.memberName.toLowerCase().includes(lowercasedSearchTerm)) ||
            log.messageShown.toLowerCase().includes(lowercasedSearchTerm)
        );
    }

    // Apply date filters to the results
    return logsToFilter.filter(log => {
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
      return dateMatch;
    });
  }, [logs, searchTerm, filterDateStart, filterDateEnd]);
  
  
  const getLogsForExport = (): CheckinLogEntry[] | null => {
    if (!exportStartDate || !exportEndDate) {
      toast({ title: "Rango de Fechas Requerido", description: "Por favor, selecciona una fecha de inicio y fin para exportar.", variant: "destructive" });
      return null;
    }
    if (exportEndDate < exportStartDate) {
      toast({ title: "Rango de Fechas Inválido", description: "La fecha de fin no puede ser anterior a la fecha de inicio.", variant: "destructive"});
      return null;
    }

    const logsToExport = filteredLogs.filter(log => {
      const logDate = parseISO(log.timestamp);
      if (!isValid(logDate)) return false;
      const startOfDay = new Date(exportStartDate.getFullYear(), exportStartDate.getMonth(), exportStartDate.getDate(), 0, 0, 0);
      const endOfDay = new Date(exportEndDate.getFullYear(), exportEndDate.getMonth(), exportEndDate.getDate(), 23, 59, 59);
      return logDate >= startOfDay && logDate <= endOfDay;
    });

    if (logsToExport.length === 0) {
      toast({ title: "Sin Datos para Exportar", description: "No se encontraron registros de check-in en el rango de fechas seleccionado." });
      return null;
    }
    return logsToExport;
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
      const startDateFormatted = format(exportStartDate!, "yyyy-MM-dd");
      const endDateFormatted = format(exportEndDate!, "yyyy-MM-dd");
      link.setAttribute("href", url);
      link.setAttribute("download", `asistencias_${startDateFormatted}_a_${endDateFormatted}.csv`);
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
    toast({ title: "Exportación a PDF (Simulación)", description: `La exportación a PDF de ${logsToExport.length} registros está en desarrollo.`, duration: 5000 });
  };


  return (
    <>
      <div className="space-y-8">
        <div className="p-4 border rounded-lg shadow-sm bg-card space-y-4">
            <h3 className="text-lg font-medium text-foreground">Exportar Registros de Asistencia</h3>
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
        <div className="space-y-4">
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
