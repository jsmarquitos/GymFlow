
"use client";

import { useState, useEffect, useMemo } from "react";
import type { CheckinLogEntry } from "@/types";
import { AttendanceLogTable } from "./AttendanceLogTable";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Trash2, Loader2 } from "lucide-react";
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

const CHECKIN_LOGS_COLLECTION = 'checkinLogs';
const LOGS_FETCH_LIMIT = 100; 

export function AttendanceLogClient() {
  const [logs, setLogs] = useState<CheckinLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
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
      (error) => {
        console.error("Error obteniendo registros de check-in en tiempo real desde Firestore", error);
        setLogs([]);
        setIsLoading(false);
        toast({
          title: "Error al Cargar Registros",
          description: "No se pudieron cargar los registros de asistencia en tiempo real.",
          variant: "destructive",
        });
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

        const batchArray = [];
        let currentBatch = writeBatch(db);
        let currentBatchSize = 0;

        querySnapshot.docs.forEach((doc) => {
            currentBatch.delete(doc.ref);
            currentBatchSize++;
            if (currentBatchSize === 500) {
                batchArray.push(currentBatch);
                currentBatch = writeBatch(db);
                currentBatchSize = 0;
            }
        });

        if (currentBatchSize > 0) {
            batchArray.push(currentBatch);
        }

        await Promise.all(batchArray.map(batch => batch.commit()));
        
        toast({ title: "Éxito", description: `Se han eliminado ${querySnapshot.size} registros de asistencia.` });
    } catch (error) {
        console.error("Error eliminando registros de check-in:", error);
        toast({ title: "Error", description: "No se pudieron eliminar los registros.", variant: "destructive" });
    } finally {
        setIsDeleting(false);
        setIsDeleteDialogOpen(false);
    }
  };

  const filteredLogs = useMemo(() => {
    if (!searchTerm.trim()) {
      return logs;
    }
    const lowercasedFilter = searchTerm.toLowerCase();
    return logs.filter(log =>
      (log.memberName && log.memberName.toLowerCase().includes(lowercasedFilter)) ||
      log.dniSearched.toLowerCase().includes(lowercasedFilter) ||
      log.messageShown.toLowerCase().includes(lowercasedFilter)
    );
  }, [logs, searchTerm]);

  return (
    <>
      <div className="space-y-8">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <div className="relative w-full sm:flex-grow">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Buscar por miembro, DNI o mensaje..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 w-full"
              />
            </div>
            <Button
              variant="destructive"
              onClick={() => setIsDeleteDialogOpen(true)}
              disabled={isLoading || logs.length === 0}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Eliminar Todos los Registros
            </Button>
          </div>
          <AttendanceLogTable logs={filteredLogs} isLoading={isLoading} />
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
