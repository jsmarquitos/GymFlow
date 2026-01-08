
"use client";

import type { CheckinLogEntry } from "@/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { Loader2, UserCircle, MessageSquare, CalendarClock, Fingerprint, AlertCircle } from "lucide-react";

interface AttendanceLogTableProps {
  logs: CheckinLogEntry[];
  isLoading: boolean;
  fetchLimit: number;
  searchTerm: string;
}

export function AttendanceLogTable({ logs, isLoading, fetchLimit, searchTerm }: AttendanceLogTableProps) {

  const formatTimestamp = (isoString: string) => {
    try {
      return new Date(isoString).toLocaleString('es-ES', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
    } catch (e) {
      return "Fecha inválida";
    }
  };

  const getStatusBadgeVariant = (status: CheckinLogEntry['statusShown']): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
      case 'success': return 'default'; // Greenish in theme
      case 'warning': return 'secondary'; // Yellowish in theme
      case 'error': return 'destructive'; // Reddish in theme
      case 'info': return 'outline'; // Neutral
      default: return 'outline';
    }
  };
   const getStatusIcon = (status: CheckinLogEntry['statusShown']) => {
    switch (status) {
      case 'success': return <UserCircle className="mr-1.5 h-3.5 w-3.5" />;
      case 'warning': return <AlertCircle className="mr-1.5 h-3.5 w-3.5" />;
      case 'error': return <AlertCircle className="mr-1.5 h-3.5 w-3.5 text-destructive-foreground" />;
      case 'info': return <Fingerprint className="mr-1.5 h-3.5 w-3.5" />;
      default: return null;
    }
  };

  const translateStatus = (status: CheckinLogEntry['statusShown']): string => {
    switch (status) {
      case 'success': return 'Éxito';
      case 'warning': return 'Advertencia';
      case 'error': return 'Error';
      case 'info': return 'Informativo';
      default: return status.charAt(0).toUpperCase() + status.slice(1);
    }
  };

  const isDniSearch = /^\d{7,8}$/.test(searchTerm.trim());
  const captionText = isDniSearch
    ? `Mostrando todos los registros históricos para el DNI buscado.`
    : `Mostrando hasta ${fetchLimit} de los registros más recientes.`;


  if (isLoading) {
    return (
      <div className="flex justify-center items-center p-8 min-h-[200px] border rounded-md">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Cargando registros...</p>
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div className="text-center py-10 border rounded-md">
        <p className="text-xl text-muted-foreground">No hay registros que coincidan con los filtros.</p>
        <p className="text-sm text-muted-foreground">{ isDniSearch ? "No se encontraron registros para el DNI buscado." : `Prueba a cambiar los filtros o el rango de fechas. Se muestran los últimos ${fetchLimit} registros.`}</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-[calc(100vh-350px)]">
      <div className="rounded-md border shadow-sm">
        <Table>
          <TableCaption>{captionText}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[180px]">
                <CalendarClock className="inline-block mr-1.5 h-4 w-4 text-muted-foreground" />
                Fecha y Hora
              </TableHead>
              <TableHead className="w-[120px]">
                <Fingerprint className="inline-block mr-1.5 h-4 w-4 text-muted-foreground" />
                DNI Buscado
                </TableHead>
              <TableHead>
                <UserCircle className="inline-block mr-1.5 h-4 w-4 text-muted-foreground" />
                Miembro
              </TableHead>
              <TableHead className="w-[150px]">
                Estado
              </TableHead>
              <TableHead>
                <MessageSquare className="inline-block mr-1.5 h-4 w-4 text-muted-foreground" />
                Mensaje Mostrado
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((log) => (
              <TableRow key={log.logId}>
                <TableCell className="text-xs">{formatTimestamp(log.timestamp)}</TableCell>
                <TableCell className="font-mono text-xs">{log.dniSearched}</TableCell>
                <TableCell className="text-xs">{log.memberName || <span className="text-muted-foreground italic">N/A</span>}</TableCell>
                <TableCell>
                  <Badge
                    variant={getStatusBadgeVariant(log.statusShown)}
                    className={cn("text-xs",
                        log.statusShown === 'success' && 'bg-green-500/20 text-green-700 dark:bg-green-500/10 dark:text-green-400 border-green-500/30',
                        log.statusShown === 'warning' && 'bg-yellow-500/20 text-yellow-700 dark:bg-yellow-500/10 dark:text-yellow-400 border-yellow-500/30',
                        log.statusShown === 'error' && 'bg-red-500/20 text-red-700 dark:bg-red-500/10 dark:text-red-400 border-red-500/30',
                        log.statusShown === 'info' && 'bg-blue-500/20 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400 border-blue-500/30'
                    )}
                  >
                    {getStatusIcon(log.statusShown)}
                    {translateStatus(log.statusShown)}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs max-w-xs truncate" title={log.messageShown}>{log.messageShown}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ScrollArea>
  );
}
