
"use client";

import type { PaymentRecord, PaymentStatus } from "@/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Edit, Trash2, MoreHorizontal, AlertTriangle, CheckCircle, Clock, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/constants";
import type { Timestamp } from 'firebase/firestore';

interface PaymentsTableProps {
  payments: PaymentRecord[];
  onEdit: (paymentItem: PaymentRecord) => void;
  onDelete: (paymentId: string) => void;
  currentPage: number;
  totalPages: number;
  goToNextPage: () => void;
  goToPreviousPage: () => void;
  totalPaymentsCount: number;
  itemsPerPage: number;
}

const getStatusIcon = (status: PaymentStatus) => {
  switch (status) {
    case "Pagado": return <CheckCircle className="mr-1 h-3 w-3" />;
    case "Pendiente": return <Clock className="mr-1 h-3 w-3" />;
    case "Vencido": return <AlertTriangle className="mr-1 h-3 w-3" />;
    case "Cancelado": return <XCircle className="mr-1 h-3 w-3" />;
    default: return null;
  }
};

const formatTimestamp = (timestamp: any): string => {
    if (!timestamp) return 'N/A';
    if (timestamp.toDate) { // Check if it's a Firestore Timestamp
        return (timestamp as Timestamp).toDate().toLocaleString('es-AR', {
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit'
        });
    }
    // Fallback for string or other types, though might be less accurate
    try {
        return new Date(timestamp).toLocaleString('es-AR');
    } catch (e) {
        return 'Fecha Inválida';
    }
};

export function PaymentsTable({ 
  payments, 
  onEdit, 
  onDelete,
  currentPage,
  totalPages,
  goToNextPage,
  goToPreviousPage,
  totalPaymentsCount,
  itemsPerPage
}: PaymentsTableProps) {
  if (totalPaymentsCount === 0) {
    return <p className="text-muted-foreground text-center py-8">No hay registros de pago que coincidan con los filtros.</p>;
  }

  const startIndex = (currentPage - 1) * itemsPerPage + 1;
  const endIndex = Math.min(startIndex + itemsPerPage - 1, totalPaymentsCount);

  return (
    <div className="rounded-md border shadow-sm">
      <Table>
        <TableCaption>Mostrando {startIndex} a {endIndex} de {totalPaymentsCount} pagos.</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Miembro</TableHead>
            <TableHead>Fecha de Pago</TableHead>
            <TableHead>Fecha de Registro</TableHead>
            <TableHead className="text-right">Monto</TableHead>
            <TableHead>Método</TableHead>
            <TableHead>Período Cubierto</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="text-right w-[100px]">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {payments.map((payment) => (
            <TableRow key={payment.id}>
              <TableCell className="font-medium">{payment.memberName}</TableCell>
              <TableCell>{formatDate(payment.paymentDate)}</TableCell>
              <TableCell className="text-xs text-muted-foreground">{formatTimestamp(payment.createdAt)}</TableCell>
              <TableCell className="text-right">${payment.amount.toFixed(2)}</TableCell>
              <TableCell>{payment.paymentMethod}</TableCell>
              <TableCell>{formatDate(payment.coveredPeriodStart)} - {formatDate(payment.coveredPeriodEnd)}</TableCell>
              <TableCell>
                <Badge
                  variant={
                    payment.status === "Pagado" ? "default" :
                    payment.status === "Pendiente" ? "secondary" :
                    payment.status === "Vencido" ? "destructive" :
                    "outline"
                  }
                   className={cn(
                    payment.status === 'Pagado' && 'bg-green-500/80 hover:bg-green-500/70 text-white',
                    payment.status === 'Pendiente' && 'bg-yellow-500/80 hover:bg-yellow-500/70 text-black',
                    payment.status === 'Vencido' && 'bg-red-500/80 hover:bg-red-500/70 text-white',
                    payment.status === 'Cancelado' && 'bg-gray-500/80 hover:bg-gray-500/70 text-white'
                  )}
                >
                  {getStatusIcon(payment.status)}
                  {payment.status}
                </Badge>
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
                    <DropdownMenuItem onClick={() => onEdit(payment)}>
                      <Edit className="mr-2 h-4 w-4" /> Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onDelete(payment.id)} className="text-destructive focus:text-destructive focus:bg-destructive/10">
                      <Trash2 className="mr-2 h-4 w-4" /> Eliminar
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
       <div className="flex items-center justify-between p-4 border-t">
        <div className="text-sm font-semibold text-muted-foreground">
          Total de Pagos: {totalPaymentsCount}
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground">
            Página {currentPage} de {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={goToPreviousPage}
              disabled={currentPage === 1}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={goToNextPage}
              disabled={currentPage === totalPages}
            >
              Siguiente
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
