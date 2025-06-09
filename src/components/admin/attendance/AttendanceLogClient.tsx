
"use client";

import { useState, useEffect } from "react";
import type { CheckinLogEntry } from "@/types";
import { AttendanceLogTable } from "./AttendanceLogTable";
import { Button } from "@/components/ui/button";
import { RotateCcw, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";

const CHECKIN_LOGS_STORAGE_KEY = 'GYMFLOW_CHECKIN_LOGS';

export function AttendanceLogClient() {
  const [logs, setLogs] = useState<CheckinLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
  const { toast } = useToast();

  const loadLogs = () => {
    setIsLoading(true);
    if (typeof window !== 'undefined') {
      try {
        const storedLogs = localStorage.getItem(CHECKIN_LOGS_STORAGE_KEY);
        setLogs(storedLogs ? JSON.parse(storedLogs) : []);
      } catch (error) {
        console.error("Error leyendo registros de check-in desde localStorage", error);
        setLogs([]);
        toast({
          title: "Error al cargar registros",
          description: "No se pudieron cargar los registros de asistencia desde el almacenamiento local.",
          variant: "destructive",
        });
      }
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const handleClearLogs = () => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(CHECKIN_LOGS_STORAGE_KEY);
        setLogs([]);
        toast({
          title: "Registros Eliminados",
          description: "Todos los registros de asistencia locales han sido eliminados.",
        });
      } catch (error)
      {
        console.error("Error eliminando registros de check-in de localStorage", error);
        toast({
          title: "Error al eliminar",
          description: "No se pudieron eliminar los registros de asistencia.",
          variant: "destructive",
        });
      }
    }
    setIsClearConfirmOpen(false);
  };


  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <Button onClick={loadLogs} variant="outline" size="sm" disabled={isLoading}>
          <RotateCcw className="mr-2 h-4 w-4" />
          Recargar Registros
        </Button>
        <AlertDialog open={isClearConfirmOpen} onOpenChange={setIsClearConfirmOpen}>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="sm" disabled={isLoading || logs.length === 0}>
              <Trash2 className="mr-2 h-4 w-4" />
              Limpiar Registros
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Estás seguro de limpiar los registros?</AlertDialogTitle>
              <AlertDialogDescription>
                Esta acción eliminará todos los registros de asistencia guardados localmente en este navegador.
                Esta acción no se puede deshacer.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleClearLogs} className="bg-destructive hover:bg-destructive/90">
                Sí, Limpiar Registros
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      <AttendanceLogTable logs={logs} isLoading={isLoading} />
    </div>
  );
}
