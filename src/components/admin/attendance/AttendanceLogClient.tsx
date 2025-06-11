
"use client";

import { useState, useEffect, useCallback } from "react";
import type { CheckinLogEntry } from "@/types";
import { AttendanceLogTable } from "./AttendanceLogTable";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, query, orderBy, limit as firestoreLimit } from 'firebase/firestore';

const CHECKIN_LOGS_COLLECTION = 'checkinLogs';
const LOGS_FETCH_LIMIT = 100; // Limit the number of logs fetched

export function AttendanceLogClient() {
  const [logs, setLogs] = useState<CheckinLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  const fetchLogs = useCallback(async () => {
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
    try {
      const logsCollectionRef = collection(db, CHECKIN_LOGS_COLLECTION);
      const q = query(logsCollectionRef, orderBy("timestamp", "desc"), firestoreLimit(LOGS_FETCH_LIMIT));
      const querySnapshot = await getDocs(q);
      const fetchedLogs = querySnapshot.docs.map(doc => doc.data() as CheckinLogEntry);
      setLogs(fetchedLogs);
    } catch (error) {
      console.error("Error obteniendo registros de check-in desde Firestore", error);
      setLogs([]);
      toast({
        title: "Error al Cargar Registros",
        description: "No se pudieron cargar los registros de asistencia desde Firestore.",
        variant: "destructive",
      });
    }
    setIsLoading(false);
  }, [toast]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <Button onClick={fetchLogs} variant="outline" size="sm" disabled={isLoading}>
          <RotateCcw className="mr-2 h-4 w-4" />
          Recargar Registros (Firestore)
        </Button>
        {/* 
          La funcionalidad de "Limpiar Registros" se ha eliminado temporalmente.
          Borrar datos de una colección centralizada como Firestore es una operación delicada
          y requiere una implementación más cuidadosa (ej. soft delete, confirmaciones adicionales, permisos).
          Si es necesario, se puede re-implementar considerando estos aspectos.
        */}
      </div>
      <AttendanceLogTable logs={logs} isLoading={isLoading} />
    </div>
  );
}
