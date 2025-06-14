
"use client";

import { useState, useEffect, useCallback } from "react";
import type { CheckinLogEntry } from "@/types";
import { AttendanceLogTable } from "./AttendanceLogTable";
import { GymOccupancyChart } from "./GymOccupancyChart"; // Import the new chart component
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, query, orderBy, limit as firestoreLimit } from 'firebase/firestore';

const CHECKIN_LOGS_COLLECTION = 'checkinLogs';
const LOGS_FETCH_LIMIT = 100; // Limit the number of logs fetched for the table

export function AttendanceLogClient() {
  const [logs, setLogs] = useState<CheckinLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  // For a more accurate occupancy chart, we might fetch more logs or all logs.
  // For now, the chart will use the same LOGS_FETCH_LIMIT as the table.
  // This can be extended later if needed.
  const fetchLogs = useCallback(async (fetchLimit = LOGS_FETCH_LIMIT) => {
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
      // Consider fetching more for the chart, or even all, then slicing for the table.
      // For simplicity, using the same limit for now.
      const q = query(logsCollectionRef, orderBy("timestamp", "desc"), firestoreLimit(fetchLimit));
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
    <div className="space-y-8">
      <GymOccupancyChart logs={logs} isLoading={isLoading} /> 
      
      <div className="space-y-4">
        <div className="flex justify-between items-center">
            <h3 className="text-xl font-semibold text-foreground">Detalle de Registros Recientes</h3>
          <Button onClick={() => fetchLogs()} variant="outline" size="sm" disabled={isLoading}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Recargar Registros (Firestore)
          </Button>
        </div>
        <AttendanceLogTable logs={logs} isLoading={isLoading} />
      </div>
    </div>
  );
}
