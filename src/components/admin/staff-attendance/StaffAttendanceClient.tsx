"use client";

import { useState, useEffect, useMemo } from "react";
import { db } from "@/lib/firebaseConfig";
import { collection, query, orderBy, onSnapshot, where, Timestamp } from "firebase/firestore";
import type { StaffAttendanceLog } from "@/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CalendarIcon, Search, FileSpreadsheet, Loader2, LogIn, LogOut, Clock } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format, parseISO, isValid, startOfDay, endOfDay } from "date-fns";
import { es } from "date-fns/locale";
import * as XLSX from "xlsx";
import { useToast } from "@/hooks/use-toast";

export function StaffAttendanceClient() {
  const [logs, setLogs] = useState<StaffAttendanceLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterDateStart, setFilterDateStart] = useState<Date | undefined>();
  const [filterDateEnd, setFilterDateEnd] = useState<Date | undefined>();
  const { toast } = useToast();

  useEffect(() => {
    if (!db) return;
    setIsLoading(true);
    const logsRef = collection(db, "staffAttendance");
    const q = query(logsRef, orderBy("timestamp", "desc"));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedLogs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as StaffAttendanceLog));
      setLogs(fetchedLogs);
      setIsLoading(false);
    }, (error) => {
      console.error("Error al cargar logs de personal:", error);
      toast({ title: "Error", description: "No se pudieron cargar los datos de asistencia laboral.", variant: "destructive" });
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [toast]);

  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      const nameMatch = log.staffName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                        log.dni.includes(searchTerm);
      
      let dateMatch = true;
      const logDate = parseISO(log.timestamp);
      if (filterDateStart) {
        dateMatch = dateMatch && logDate >= startOfDay(filterDateStart);
      }
      if (filterDateEnd) {
        dateMatch = dateMatch && logDate <= endOfDay(filterDateEnd);
      }
      return nameMatch && dateMatch;
    });
  }, [logs, searchTerm, filterDateStart, filterDateEnd]);

  const handleExportExcel = () => {
    if (filteredLogs.length === 0) {
      toast({ title: "Sin datos", description: "No hay registros para exportar." });
      return;
    }

    const dataToExport = filteredLogs.map(log => ({
      "Nombre y Apellido": log.staffName,
      "DNI": log.dni,
      "Fecha": format(parseISO(log.timestamp), "dd/MM/yyyy"),
      "Hora": format(parseISO(log.timestamp), "HH:mm:ss"),
      "Tipo de Registro": log.type === 'entrada' ? 'Ingreso' : 'Egreso'
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Asistencia Personal");
    
    const fileName = `Asistencia_Personal_${format(new Date(), "yyyy-MM-dd")}.xlsx`;
    XLSX.writeFile(workbook, fileName);
    
    toast({ title: "Éxito", description: "Reporte de asistencia laboral descargado." });
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row justify-between items-center gap-4 p-4 border rounded-lg bg-card">
        <div className="flex flex-col sm:flex-row gap-4 w-full lg:w-auto items-center">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar por nombre o DNI..." 
              value={searchTerm} 
              onChange={(e) => setSearchTerm(e.target.value)} 
              className="pl-8"
            />
          </div>
          <div className="flex gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("w-[150px] justify-start text-left font-normal", !filterDateStart && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {filterDateStart ? format(filterDateStart, "dd/MM/yy") : "Desde"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={filterDateStart} onSelect={setFilterDateStart} initialFocus />
              </PopoverContent>
            </Popover>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("w-[150px] justify-start text-left font-normal", !filterDateEnd && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {filterDateEnd ? format(filterDateEnd, "dd/MM/yy") : "Hasta"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={filterDateEnd} onSelect={setFilterDateEnd} initialFocus />
              </PopoverContent>
            </Popover>
          </div>
        </div>
        <Button onClick={handleExportExcel} className="w-full lg:w-auto bg-green-600 hover:bg-green-700">
          <FileSpreadsheet className="mr-2 h-4 w-4" />
          Exportar a Excel
        </Button>
      </div>

      <div className="rounded-md border shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha y Hora</TableHead>
              <TableHead>Personal</TableHead>
              <TableHead>DNI</TableHead>
              <TableHead className="text-center">Tipo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredLogs.length > 0 ? (
              filteredLogs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="text-sm">
                    <div className="flex items-center">
                      <Clock className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                      {format(parseISO(log.timestamp), "dd/MM/yyyy HH:mm", { locale: es })}
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">{log.staffName}</TableCell>
                  <TableCell className="text-sm">{log.dni}</TableCell>
                  <TableCell className="text-center">
                    <Badge 
                      variant={log.type === 'entrada' ? 'default' : 'secondary'}
                      className={cn(
                        log.type === 'entrada' ? "bg-green-500/20 text-green-700" : "bg-red-500/20 text-red-700"
                      )}
                    >
                      {log.type === 'entrada' ? <LogIn className="mr-1.5 h-3 w-3" /> : <LogOut className="mr-1.5 h-3 w-3" />}
                      {log.type.toUpperCase()}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                  No se encontraron registros de asistencia laboral.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
