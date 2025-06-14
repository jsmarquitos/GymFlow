
"use client";

import { useState, useEffect, useCallback } from "react";
import type { CheckinLogEntry } from "@/types";
import { GymOccupancyChart } from "@/components/admin/attendance/GymOccupancyChart"; 
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, query, orderBy, limit as firestoreLimit } from 'firebase/firestore';

const CHECKIN_LOGS_COLLECTION = 'checkinLogs';
const OCCUPANCY_LOGS_FETCH_LIMIT = 500; 

export function OccupancyPageClient() {
  const [logs, setLogs] = useState<CheckinLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  const fetchOccupancyLogs = useCallback(async () => {
    setIsLoading(true);
    if (!db) {
      toast({
        title: "Error de Configuración",
        description: "Firestore no está inicializado. No se pueden cargar los datos de ocupación.",
        variant: "destructive",
      });
      setLogs([]);
      setIsLoading(false);
      return;
    }
    try {
      const logsCollectionRef = collection(db, CHECKIN_LOGS_COLLECTION);
      const q = query(logsCollectionRef, orderBy("timestamp", "desc"), firestoreLimit(OCCUPANCY_LOGS_FETCH_LIMIT));
      const querySnapshot = await getDocs(q);
      const fetchedLogs = querySnapshot.docs.map(doc => doc.data() as CheckinLogEntry);
      setLogs(fetchedLogs);
    } catch (error) {
      console.error("Error obteniendo registros para el gráfico de ocupación desde Firestore", error);
      setLogs([]);
      toast({
        title: "Error al Cargar Datos",
        description: "No se pudieron cargar los datos para el gráfico de ocupación.",
        variant: "destructive",
      });
    }
    setIsLoading(false);
  }, [toast]);

  useEffect(() => {
    fetchOccupancyLogs();
  }, [fetchOccupancyLogs]);

  return (
    <div className="space-y-6">
       <div className="flex justify-end">
          <Button onClick={() => fetchOccupancyLogs()} variant="outline" size="sm" disabled={isLoading}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Recargar Datos del Gráfico
          </Button>
        </div>
      {/* The GymOccupancyChart itself renders a Card */}
      <GymOccupancyChart logs={logs} isLoading={isLoading} chartHeight="300px" fetchLimit={OCCUPANCY_LOGS_FETCH_LIMIT} />
    </div>
  );
}
