
"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import type { CheckinLogEntry } from "@/types";
import { AttendanceLogTable } from "./AttendanceLogTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RotateCcw, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { db } from '@/lib/firebaseConfig';
import { collection, getDocs, query, orderBy, limit as firestoreLimit } from 'firebase/firestore';

const CHECKIN_LOGS_COLLECTION = 'checkinLogs';
const LOGS_FETCH_LIMIT = 100; 

export function AttendanceLogClient() {
  const [logs, setLogs] = useState<CheckinLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const { toast } = useToast();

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
          <Button onClick={() => fetchLogs()} variant="outline" size="sm" disabled={isLoading} className="w-full sm:w-auto">
            <RotateCcw className="mr-2 h-4 w-4" />
            Recargar Registros
          </Button>
        </div>
        <AttendanceLogTable logs={filteredLogs} isLoading={isLoading} />
      </div>
    </div>
  );
}
