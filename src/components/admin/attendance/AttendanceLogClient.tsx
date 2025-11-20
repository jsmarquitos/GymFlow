
"use client";

import { useState, useEffect, useMemo } from "react";
import type { CheckinLogEntry, SecurityRuleContext } from "@/types";
import { AttendanceLogTable } from "./AttendanceLogTable";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Trash2, Loader2, CalendarIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { db } from '@/lib/firebaseConfig';
import { collection, query, orderBy, limit as firestoreLimit, onSnapshot, getDocs, writeBatch } from 'firebase/firestore';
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
const LOGS_FETCH_LIMIT = 500; // Increased limit for better date filtering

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
    const q = query(logsCollectionRef, orderBy("timestamp", "desc"), firestoreLimit(LOGS_FETCH_LIMIT));

    const unsubscribe = onSnapshot(q, 
      (querySnapshot) => {
        const fetchedLogs = querySnapshot.docs.map(doc => doc.data() as CheckinLogEntry);
        setLogs(fetchedLogs);
        setIsLoading(false);
      },
      async (error) => {
        console.error("Error obteniendo registros de check-in en tiempo real desde Firestore", error);
        
        const permissionError = new FirestorePermissionError({
          path: logsCollectionRef.path,
          operation: 'list',
        } satisfies SecurityRuleContext);
        errorEmitter.emit('permission-error', permissionError);

        setLogs([]);
        setIsLoading(false);
        // Toast is now handled by the listener
      }
    );

    // Cleanup function to unsubscribe from the listener when the component unmounts
    return () => unsubscribe();
  }, [toast]);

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

        // Use .catch() for permission error handling
        batch.commit().catch(async (serverError) => {
            const permissionError = new FirestorePermissionError({
                path: logsCollectionRef.path,
                operation: 'delete', // This is a batch delete on a collection
            } satisfies SecurityRuleContext);
            errorEmitter.emit('permission-error', permissionError);
            setIsDeleting(false);
            setIsDeleteDialogOpen(false);
        }).then(() => {
            if (!isDeleting) return; // If error was caught, don't toast success
            toast({ title: "Éxito", description: `Se han eliminado ${querySnapshot.size} registros de asistencia.` });
            setIsDeleting(false);
            setIsDeleteDialogOpen(false);
        });
        
    } catch (error) { // Catch errors from getDocs
        console.error("Error obteniendo documentos para eliminar:", error);
        const permissionError = new FirestorePermissionError({
            path: CHECKIN_LOGS_COLLECTION,
            operation: 'list', // getDocs is a 'list' operation
        } satisfies SecurityRuleContext);
        errorEmitter.emit('permission-error', permissionError);
        setIsDeleting(false);
        setIsDeleteDialogOpen(false);
    }
  };

  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      const searchTermMatch = !searchTerm.trim() ||
        (log.memberName && log.memberName.toLowerCase().includes(searchTerm.toLowerCase())) ||
        log.dniSearched.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.messageShown.toLowerCase().includes(searchTerm.toLowerCase());

      let dateMatch = true;
      try {
        const logDate = parseISO(log.timestamp);
        if (!isValid(logDate)) {
          dateMatch = false; // Exclude logs with invalid timestamps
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
          dateMatch = false; // Error parsing date, exclude
      }

      return searchTermMatch && dateMatch;
    });
  }, [logs, searchTerm, filterDateStart, filterDateEnd]);

  return (
    <>
      <div className="space-y-8">
        <div className="space-y-4">
          <div className="flex flex-col xl:flex-row justify-between items-center gap-4 p-4 border rounded-lg shadow-sm bg-card">
            <div className="flex flex-col sm:flex-row gap-4 w-full xl:w-auto flex-grow flex-wrap items-center">
              <div className="relative flex-grow sm:flex-grow-0 sm:w-auto">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Buscar por miembro, DNI..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 w-full sm:min-w-[250px]"
                />
              </div>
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
          <AttendanceLogTable logs={filteredLogs} isLoading={isLoading} fetchLimit={LOGS_FETCH_LIMIT} />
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

    