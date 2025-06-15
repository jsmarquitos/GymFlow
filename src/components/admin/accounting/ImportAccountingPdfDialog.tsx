
"use client";

import React, { useState, useCallback, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, UploadCloud, FileText, AlertTriangle, CheckCircle, Info, ListChecks, CalendarDays, Edit3, Banknote } from 'lucide-react';
import type { AccountingEntry, TransactionType, IncomeCategory, ExpenseCategory } from '@/types';
import { format, parse } from "date-fns"; 
import { es } from "date-fns/locale";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHeader, TableHead, TableRow, TableCaption } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES } from '@/lib/constants';
import { useToast } from '@/hooks/use-toast'; // Import useToast

// Represents a single extracted transaction before full validation/typing for AccountingEntry
interface ExtractedTransaction {
  originalIndex: number; // To track back to the PDF or original list
  date: string; // DD-MM-YYYY from PDF
  description: string;
  operationId: string;
  amount: number; // Raw numeric amount, positive for income, negative for expense
  status: 'pending' | 'imported' | 'error';
  error?: string;
}

interface ImportAccountingPdfDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSubmit: (data: Omit<AccountingEntry, 'id' | 'memberName' | 'relatedPaymentId'>) => Promise<void>; 
}

export function ImportAccountingPdfDialog({ isOpen, onOpenChange, onSubmit }: ImportAccountingPdfDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isProcessingPdf, setIsProcessingPdf] = useState(false);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const [extractedTransactions, setExtractedTransactions] = useState<ExtractedTransaction[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const { toast } = useToast(); // Initialize useToast

  const resetDialog = useCallback(() => {
    setSelectedFile(null);
    setIsProcessingPdf(false);
    setProcessingError(null);
    setExtractedTransactions([]);
    setIsImporting(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      resetDialog();
    }
  }, [isOpen, resetDialog]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const file = event.target.files[0];
      if (file.type === "application/pdf") {
        setSelectedFile(file);
        setProcessingError(null);
        setExtractedTransactions([]); 
        processPdfForAccounting(file);
      } else {
        setSelectedFile(null);
        setProcessingError("Por favor, selecciona un archivo PDF.");
        setExtractedTransactions([]);
      }
    } else {
      setSelectedFile(null);
      setExtractedTransactions([]);
    }
  };

  const parseAmount = (amountStr: string): number => {
    const cleaned = amountStr.replace(/\$\s*/g, '').replace(/\./g, '').replace(/,/g, '.');
    return parseFloat(cleaned);
  };


  const processPdfForAccounting = async (file: File) => {
    if (!file) return;
    setIsProcessingPdf(true);
    setProcessingError(null);
    setExtractedTransactions([]);

    await new Promise(resolve => setTimeout(resolve, 1500)); 

    if (file.name.toLowerCase().includes("error")) {
      setProcessingError("Simulación: Error al procesar el PDF. No se pudo extraer información.");
      setIsProcessingPdf(false);
      return;
    }

    const simulatedData: ExtractedTransaction[] = [
      { originalIndex: 0, date: "01-06-2025", description: "Transferencia enviada Jorge Alberto Saban", operationId: "113561202676", amount: parseAmount("$-50.280,00"), status: 'pending' },
      { originalIndex: 1, date: "02-06-2025", description: "Rendimientos", operationId: "1729741638922", amount: parseAmount("$2.242,79"), status: 'pending' },
      { originalIndex: 2, date: "02-06-2025", description: "Transferencia recibida Sergio Dain Molina", operationId: "113135603357", amount: parseAmount("$30.000,00"), status: 'pending' },
      { originalIndex: 3, date: "02-06-2025", description: "Transferencia recibida FERNANDO ALBERTO FERRARI BARTOLINI", operationId: "113608343944", amount: parseAmount("$15.000,00"), status: 'pending' },
      { originalIndex: 4, date: "02-06-2025", description: "Transferencia recibida ORTUNO ANDREA ANTONIA", operationId: "113610365836", amount: parseAmount("$30.000,00"), status: 'pending' },
      { originalIndex: 5, date: "03-06-2025", description: "Pago de servicios DIGITAL HOUSE SA", operationId: "MP1234567890", amount: parseAmount("$-12.500,00"), status: 'pending' },
      { originalIndex: 6, date: "03-06-2025", description: "Transferencia recibida MARIA LUISA GOMEZ", operationId: "113610365999", amount: parseAmount("$25.000,00"), status: 'pending' },
      { originalIndex: 7, date: "04-06-2025", description: "Ingreso de dinero por QR", operationId: "QR778899001", amount: parseAmount("$5.000,00"), status: 'pending' },
      { originalIndex: 8, date: "04-06-2025", description: "Débito automático Netflix.com", operationId: "DEBNETFLIX0625", amount: parseAmount("$-3.500,00"), status: 'pending' },
      { originalIndex: 9, date: "05-06-2025", description: "Transferencia enviada Equipos Fitness SRL", operationId: "113561202999", amount: parseAmount("$-88.000,00"), status: 'pending' },
    ];
    
    setExtractedTransactions(simulatedData);
    setIsProcessingPdf(false);
  };

  const handleImportAllVerified = async () => {
    setIsImporting(true);
    let successCount = 0;
    let errorCount = 0;
    const updatedTransactions = [...extractedTransactions];

    for (let i = 0; i < updatedTransactions.length; i++) {
      const transaction = updatedTransactions[i];
      if (transaction.status === 'imported' || transaction.status === 'error') continue; 

      try {
        const parsedDate = parse(transaction.date, "dd-MM-yyyy", new Date());
        if (!parsedDate || isNaN(parsedDate.getTime())) {
          throw new Error(`Fecha inválida: ${transaction.date}`);
        }
        const formattedDate = format(parsedDate, "yyyy-MM-dd");

        const type: TransactionType = transaction.amount >= 0 ? 'Ingreso' : 'Gasto';
        
        let category: string;
        let supplier: string | null = null;

        if (type === 'Ingreso') {
          if (transaction.description.toLowerCase().includes("transferencia recibida")) {
            category = INCOME_CATEGORIES[0]; // "Cuota de Membresía"
          } else {
            category = INCOME_CATEGORIES[4]; // "Otro Ingreso"
          }
        } else { // Gasto
          category = EXPENSE_CATEGORIES[7]; // "Otro Gasto"
          const lowerDesc = transaction.description.toLowerCase();
          if (lowerDesc.startsWith("transferencia enviada ")) {
            supplier = transaction.description.substring("transferencia enviada ".length).trim();
          } else if (lowerDesc.startsWith("pago de servicios ")) {
             supplier = transaction.description.substring("pago de servicios ".length).trim();
          } else if (lowerDesc.startsWith("débito automático ")) {
            supplier = transaction.description.substring("débito automático ".length).trim();
          }
        }
        
        const accountingEntryData: Omit<AccountingEntry, 'id' | 'memberName' | 'relatedPaymentId'> = {
          date: formattedDate,
          type: type,
          category: category,
          description: transaction.description,
          amount: Math.abs(transaction.amount),
          supplier: supplier,
          invoiceNumber: transaction.operationId, 
          notes: `Importado desde PDF: ${selectedFile?.name || 'Desconocido'}. Operación ID: ${transaction.operationId}`,
          memberId: null, 
        };
        await onSubmit(accountingEntryData); 
        updatedTransactions[i] = { ...transaction, status: 'imported' };
        successCount++;
      } catch (e: any) {
        console.error("Error importing transaction:", transaction, e);
        updatedTransactions[i] = { ...transaction, status: 'error', error: e.message || "Error desconocido durante la importación." };
        errorCount++;
      }
    }
    setExtractedTransactions(updatedTransactions);
    setIsImporting(false);

    if (successCount > 0 && errorCount === 0) {
      toast({
        title: "Importación Exitosa",
        description: `${successCount} movimiento(s) importado(s) correctamente desde el PDF.`,
        variant: "default",
      });
      onOpenChange(false); // Close dialog only if all are successful
    } else if (successCount > 0 && errorCount > 0) {
      toast({
        title: "Importación Parcial",
        description: `${successCount} movimiento(s) importado(s). ${errorCount} tuvieron errores. Revisa los detalles en el diálogo.`,
        variant: "default", // Use default for partial success
      });
    } else if (successCount === 0 && errorCount > 0) {
      toast({
        title: "Error de Importación",
        description: `No se pudo importar ningún movimiento. ${errorCount} tuvieron errores. Revisa los detalles.`,
        variant: "destructive",
      });
    } else if (successCount === 0 && errorCount === 0 && updatedTransactions.length > 0 && updatedTransactions.every(tx => tx.status !== 'pending')) {
        toast({
            title: "Sin Cambios",
            description: "No había movimientos nuevos pendientes para importar o ya fueron procesados.",
            variant: "default",
        });
    } else if (successCount === 0 && errorCount === 0 && updatedTransactions.filter(tx => tx.status === 'pending').length === 0 && updatedTransactions.length > 0) {
        // Case where all items were already 'imported' or 'error' before clicking import.
         toast({
            title: "Nada para Importar",
            description: "Todos los movimientos listados ya han sido procesados o marcados con error.",
            variant: "default",
        });
    }
  };

  const getBadgeVariant = (status: ExtractedTransaction['status']) => {
    if (status === 'imported') return 'default'; 
    if (status === 'error') return 'destructive';
    return 'secondary'; 
  };


  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <UploadCloud className="mr-2 h-6 w-6 text-primary" />
            Importar Movimientos desde PDF (Mercado Pago Simulación)
          </DialogTitle>
          <DialogDescription>
            Sube un archivo PDF (simulando un resumen de Mercado Pago) para extraer movimientos contables.
            La extracción de datos es una simulación en esta versión.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 flex-grow overflow-y-auto space-y-4 pr-2">
          {!isImporting && extractedTransactions.length === 0 && (
            <div className="space-y-2">
              <Label htmlFor="pdf-accounting-file">Seleccionar Archivo PDF</Label>
              <Input
                id="pdf-accounting-file"
                type="file"
                accept="application/pdf"
                onChange={handleFileChange}
                disabled={isProcessingPdf || extractedTransactions.length > 0}
                className="file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
              />
              {selectedFile && <p className="text-xs text-muted-foreground">Archivo: {selectedFile.name}</p>}
            </div>
          )}

          {isProcessingPdf && (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              <p className="text-muted-foreground">Procesando PDF (simulación)...</p>
            </div>
          )}

          {processingError && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Error de Procesamiento</AlertTitle>
              <AlertDescription>{processingError}</AlertDescription>
            </Alert>
          )}
          
          {extractedTransactions.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-md font-semibold text-primary flex items-center">
                <ListChecks className="mr-2 h-5 w-5" />
                Movimientos Extraídos (Simulados) - Revisa y Confirma
              </h3>
              <Alert variant="default" className="bg-sky-500/10 border-sky-500/30 text-sky-700 dark:text-sky-300">
                  <Info className="h-4 w-4 !text-sky-700 dark:!text-sky-300" />
                  <AlertTitle>Revisión Manual</AlertTitle>
                  <AlertDescription className="text-xs">
                      Los movimientos se importarán con una categoría genérica si no es "Transferencia Recibida" (que se mapea a "Cuota de Membresía"). Podrás editarlos luego.
                      Las fechas deben estar en formato DD-MM-YYYY en el PDF.
                  </AlertDescription>
              </Alert>
              <ScrollArea className="h-[calc(90vh - 400px)] border rounded-md"> 
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead><CalendarDays className="inline-block mr-1 h-4 w-4" />Fecha</TableHead>
                      <TableHead><Edit3 className="inline-block mr-1 h-4 w-4" />Descripción</TableHead>
                      <TableHead>ID Operación</TableHead>
                      <TableHead className="text-right"><Banknote className="inline-block mr-1 h-4 w-4" />Valor</TableHead>
                      <TableHead className="text-center">Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {extractedTransactions.map((tx, index) => (
                      <TableRow key={index}>
                        <TableCell className="text-xs">{tx.date}</TableCell>
                        <TableCell className="text-xs max-w-[200px] truncate" title={tx.description}>{tx.description}</TableCell>
                        <TableCell className="text-xs font-mono">{tx.operationId}</TableCell>
                        <TableCell className={cn(
                          "text-right text-xs font-semibold",
                          tx.amount >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
                        )}>
                          {tx.amount.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })}
                        </TableCell>
                        <TableCell className="text-center">
                           <Badge variant={getBadgeVariant(tx.status)} className="text-xs capitalize">
                            {tx.status}
                           </Badge>
                           {tx.status === 'error' && tx.error && (
                            <p className="text-xxs text-destructive mt-0.5 truncate" title={tx.error}>{tx.error}</p>
                           )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {extractedTransactions.length === 0 && <TableCaption>No se extrajeron movimientos.</TableCaption>}
              </ScrollArea>

              <DialogFooter className="pt-6 border-t mt-4">
                <Button type="button" variant="outline" onClick={resetDialog} disabled={isImporting}>
                    Cancelar / Cargar Otro PDF
                </Button>
                <Button onClick={handleImportAllVerified} disabled={isImporting || extractedTransactions.filter(tx=>tx.status === 'pending').length === 0}>
                  {isImporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isImporting ? "Importando..." : "Importar Movimientos Verificados"}
                  {!isImporting && ` (${extractedTransactions.filter(tx=>tx.status === 'pending').length})`}
                </Button>
              </DialogFooter>
            </div>
          )}
        </div>

        {!isProcessingPdf && extractedTransactions.length === 0 && (
          <DialogFooter className="border-t pt-4">
            <DialogClose asChild>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cerrar
              </Button>
            </DialogClose>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

