
"use client";

import type { AccountingEntry } from "@/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Edit, Trash2, MoreHorizontal, TrendingUp, TrendingDown, Tag, CalendarDays, User, Building, FileText, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/constants";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2 } from "lucide-react";

interface AccountingTableProps {
  entries: AccountingEntry[];
  onEdit: (entry: AccountingEntry) => void;
  onDelete: (entryId: string) => void;
  isLoading: boolean;
}

export function AccountingTable({ entries, onEdit, onDelete, isLoading }: AccountingTableProps) {

  if (isLoading) {
    return (
      <div className="flex justify-center items-center p-8 min-h-[200px] border rounded-md">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Cargando movimientos...</p>
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="text-center py-10 border rounded-md">
        <p className="text-xl text-muted-foreground">No hay movimientos contables registrados.</p>
        <p className="text-sm text-muted-foreground">Añade ingresos o gastos para verlos aquí.</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-[calc(100vh-450px)]"> {/* Adjust height as needed */}
      <div className="rounded-md border shadow-sm">
        <Table>
          <TableCaption>Lista de movimientos contables registrados.</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[120px]"><CalendarDays className="inline-block mr-1.5 h-4 w-4 text-muted-foreground" />Fecha</TableHead>
              <TableHead className="w-[100px]">Tipo</TableHead>
              <TableHead><Tag className="inline-block mr-1.5 h-4 w-4 text-muted-foreground" />Categoría</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead>Relacionado Con</TableHead>
              <TableHead className="w-[120px]">Factura N°</TableHead>
              <TableHead className="text-right w-[130px]">Monto</TableHead>
              <TableHead className="w-[100px] text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell className="text-xs">{formatDate(entry.date, "dd/MM/yyyy")}</TableCell>
                <TableCell>
                  <Badge
                    variant={entry.type === "Ingreso" ? "default" : "destructive"}
                    className={cn("text-xs font-semibold",
                      entry.type === 'Ingreso' && 'bg-green-500/20 text-green-700 dark:bg-green-500/10 dark:text-green-400 border-green-500/30',
                      entry.type === 'Gasto' && 'bg-red-500/20 text-red-700 dark:bg-red-500/10 dark:text-red-400 border-red-500/30'
                    )}
                  >
                    {entry.type === "Ingreso" ? 
                      <TrendingUp className="mr-1 h-3.5 w-3.5" /> : 
                      <TrendingDown className="mr-1 h-3.5 w-3.5" />}
                    {entry.type}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs">{entry.category}</TableCell>
                <TableCell className="text-xs max-w-xs truncate" title={entry.description}>{entry.description}</TableCell>
                <TableCell className="text-xs">
                  {entry.type === 'Ingreso' && entry.memberId && (
                    <div className="flex items-center" title={`Miembro: ${entry.memberName || entry.memberId}`}>
                      <User className="mr-1 h-3 w-3 text-muted-foreground" /> {entry.memberName || entry.memberId}
                    </div>
                  )}
                  {entry.type === 'Gasto' && entry.supplier && (
                     <div className="flex items-center" title={`Proveedor: ${entry.supplier}`}>
                      <Building className="mr-1 h-3 w-3 text-muted-foreground" /> {entry.supplier}
                    </div>
                  )}
                  {!((entry.type === 'Ingreso' && entry.memberId) || (entry.type === 'Gasto' && entry.supplier)) && (
                    <span className="text-muted-foreground italic">N/A</span>
                  )}
                </TableCell>
                <TableCell className="text-xs font-mono">{entry.invoiceNumber || <span className="text-muted-foreground italic">N/A</span>}</TableCell>
                <TableCell className={cn(
                  "text-right font-semibold text-xs",
                  entry.type === "Ingreso" ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
                )}>
                  {entry.type === "Gasto" ? "-" : ""}${entry.amount.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-8 w-8 p-0">
                        <span className="sr-only">Abrir menú</span>
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => onEdit(entry)}>
                        <Edit className="mr-2 h-4 w-4" /> Editar
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => onDelete(entry.id)} className="text-destructive focus:text-destructive focus:bg-destructive/10">
                        <Trash2 className="mr-2 h-4 w-4" /> Eliminar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ScrollArea>
  );
}
