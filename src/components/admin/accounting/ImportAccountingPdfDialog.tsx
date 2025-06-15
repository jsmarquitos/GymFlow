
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
import { useToast } from '@/hooks/use-toast';

// Represents a single extracted transaction before full validation/typing for AccountingEntry
interface ExtractedTransaction {
  originalIndex: number; 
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

const parseAmount = (amountStr: string): number => {
  // Remove currency symbols, spaces, and use . as decimal separator
  const cleaned = amountStr.replace(/\$\s*/g, '').replace(/\./g, '').replace(/,/g, '.');
  return parseFloat(cleaned);
};

// Nueva función para parsear el texto extraído del PDF
const parseRawTextToTransactions = (rawText: string): ExtractedTransaction[] => {
  const transactions: ExtractedTransaction[] = [];
  const lines = rawText.split('\n');
  let processingMovements = false;
  let originalIndexCounter = 0;

  // Regex para capturar una línea de transacción del PDF de Mercado Pago
  // Ejemplo: 01-06-2025 Transferencia enviada Jorge Alberto Saban 113561202676 $-50.280,00
  // Grupo 1: Fecha (DD-MM-YYYY)
  // Grupo 2: Descripción (puede tener espacios)
  // Grupo 3: ID Operación (puede tener números, letras, puntos, guiones)
  // Grupo 4: Monto (con signo opcional, $, separadores de miles y coma decimal)
  const transactionRegex = /^(\d{2}-\d{2}-\d{4})\s+(.+?)\s+([\w.-]+)\s+\$?([-+]?\s*\d{1,3}(?:\.\d{3})*,\d{2})$/;

  for (const line of lines) {
    const trimmedLine = line.trim();

    if (trimmedLine.toUpperCase().includes("DETALLE DE MOVIMIENTOS")) {
      processingMovements = true;
      continue;
    }

    if (!processingMovements || !trimmedLine) {
      continue;
    }

    const match = trimmedLine.match(transactionRegex);
    if (match) {
      const [, date, description, operationId, amountStr] = match;
      try {
        const amount = parseAmount(amountStr);
        transactions.push({
          originalIndex: originalIndexCounter++,
          date: date.trim(),
          description: description.trim(),
          operationId: operationId.trim(),
          amount: amount,
          status: 'pending',
        });
      } catch (e) {
        console.warn("Error parsing amount for line:", trimmedLine, e);
      }
    } else {
      // Podría ser una línea que no es una transacción o una continuación, por ahora la ignoramos.
      // En una implementación más robusta, se manejarían multilíneas para descripciones.
    }
  }
  return transactions;
};


export function ImportAccountingPdfDialog({ isOpen, onOpenChange, onSubmit }: ImportAccountingPdfDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isProcessingPdf, setIsProcessingPdf] = useState(false);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const [extractedTransactions, setExtractedTransactions] = useState<ExtractedTransaction[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const { toast } = useToast();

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

  const processPdfForAccounting = async (file: File) => {
    if (!file) return;
    setIsProcessingPdf(true);
    setProcessingError(null);
    setExtractedTransactions([]);

    // ***** INICIO DE SIMULACIÓN DE EXTRACCIÓN DE TEXTO DE PDF *****
    // En una implementación real, aquí usarías una librería como pdf.js
    // para extraer el texto del `file` (que es un objeto File).
    // Ejemplo: const textContent = await extractTextFromPdf(file);
    // Por ahora, usaremos un texto simulado basado en tu ejemplo.
    
    await new Promise(resolve => setTimeout(resolve, 500)); // Simular demora de lectura

    // Texto simulado basado en la estructura del PDF de Mercado Pago
    const simulatedPdfTextContent = `
      RESUMEN DE CUENTA
      Mercado Pago
      Del 01/06/2025 al 30/06/2025

      Saldo inicial al 01/06/2025 $123.456,78

      DETALLE DE MOVIMIENTOS
      Fecha Descripción ID de la operación Valor
      01-06-2025 Transferencia enviada Jorge Alberto Saban 113561202676 $-50.280,00
      02-06-2025 Rendimientos 1729741638922 $2.242,79
      02-06-2025 Transferencia recibida Sergio Dain Molina 113135603357 $30.000,00
      02-06-2025 Transferencia recibida FERNANDO ALBERTO FERRARI BARTOLINI 113608343944 $15.000,00
      02-06-2025 Transferencia recibida ORTUNO ANDREA ANTONIA 113610365836 $30.000,00
      03-06-2025 Pago de servicios DIGITAL HOUSE SA MP1234567890 $-12.500,00
      03-06-2025 Transferencia recibida MARIA LUISA GOMEZ 113610365999 $25.000,00
      04-06-2025 Ingreso de dinero por QR QR778899001 $5.000,00
      04-06-2025 Débito automático Netflix.com DEBNETFLIX0625 $-3.500,00
      05-06-2025 Transferencia enviada Equipos Fitness SRL 113561202999 $-88.000,00
      06-06-2025 Compra con tarjeta Supermercado ABC 998877665544 $-1.570,50
      07-06-2025 Transferencia recibida Juan Perez 113610440011 $10.000,00
      08-06-2025 Retiro de efectivo Cajero XYZ RET00123 $-2.000,00
      09-06-2025 Pago de cuota Préstamo ABC PREST987 $-5.000,00
      10-06-2025 Transferencia recibida Ana Gomez 113610551122 $7.500,00

      Saldo final al 30/06/2025 $XXX.XXX,XX
    `;
    // ***** FIN DE SIMULACIÓN DE EXTRACCIÓN DE TEXTO DE PDF *****

    if (file.name.toLowerCase().includes("error")) { // Mantener simulación de error de archivo
      setProcessingError("Simulación: Error al procesar el PDF. No se pudo extraer información.");
      setIsProcessingPdf(false);
      return;
    }
    
    const parsedTransactions = parseRawTextToTransactions(simulatedPdfTextContent);
    
    if (parsedTransactions.length === 0 && !file.name.toLowerCase().includes("error")) {
       setProcessingError("No se encontraron movimientos válidos en el PDF o el formato no es reconocido. Asegúrate de que el PDF contenga 'DETALLE DE MOVIMIENTOS'.");
    }
    
    setExtractedTransactions(parsedTransactions);
    setIsProcessingPdf(false);
  };

  const handleImportAllVerified = async () => {
    setIsImporting(true);
    let successCount = 0;
    let errorCount = 0;
    const updatedTransactions = [...extractedTransactions];
    const pendingTransactionsToImport = updatedTransactions.filter(tx => tx.status === 'pending').length;

    for (let i = 0; i < updatedTransactions.length; i++) {
      const transaction = updatedTransactions[i];
      if (transaction.status === 'imported' || transaction.status === 'error') continue; 

      try {
        const parsedDate = parse(transaction.date, "dd-MM-yyyy", new Date());
        if (!parsedDate || isNaN(parsedDate.getTime())) {
          throw new Error(`Fecha inválida en PDF: ${transaction.date}`);
        }
        const formattedDate = format(parsedDate, "yyyy-MM-dd");

        const type: TransactionType = transaction.amount >= 0 ? 'Ingreso' : 'Gasto';
        
        let category: string;
        let supplier: string | null = null;
        let description = transaction.description; // Usar descripción original del PDF

        if (type === 'Ingreso') {
          if (description.toLowerCase().includes("transferencia recibida")) {
            category = INCOME_CATEGORIES[0]; // "Cuota de Membresía"
          } else {
            category = INCOME_CATEGORIES[4]; // "Otro Ingreso"
          }
        } else { // Gasto
          const lowerDesc = description.toLowerCase();
          if (lowerDesc.startsWith("transferencia enviada ")) {
            supplier = description.substring("transferencia enviada ".length).trim();
            category = EXPENSE_CATEGORIES[7]; // "Otro Gasto" (o una más específica si se puede determinar)
          } else if (lowerDesc.startsWith("pago de servicios ")) {
             supplier = description.substring("pago de servicios ".length).trim();
             category = EXPENSE_CATEGORIES[1]; // "Servicios Públicos" o similar
          } else if (lowerDesc.startsWith("débito automático ")) {
            supplier = description.substring("débito automático ".length).trim();
            category = EXPENSE_CATEGORIES[7]; // "Otro Gasto"
          } else {
            category = EXPENSE_CATEGORIES[7]; // "Otro Gasto" por defecto
          }
        }
        
        const accountingEntryData: Omit<AccountingEntry, 'id' | 'memberName' | 'relatedPaymentId'> = {
          date: formattedDate,
          type: type,
          category: category,
          description: description,
          amount: Math.abs(transaction.amount),
          supplier: supplier,
          invoiceNumber: transaction.operationId, 
          notes: `Importado desde PDF: ${selectedFile?.name || 'Desconocido'}. Operación ID original: ${transaction.operationId}`,
          memberId: null, // El mapeo a miembro específico es complejo para la importación masiva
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

    if (pendingTransactionsToImport === 0 && extractedTransactions.length > 0) {
         toast({
            title: "Nada Nuevo para Importar",
            description: "Todos los movimientos listados ya han sido procesados o marcados con error.",
            variant: "default",
        });
    } else if (successCount > 0 && errorCount === 0) {
      toast({
        title: "Importación Exitosa",
        description: `${successCount} movimiento(s) importado(s) correctamente desde el PDF.`,
        variant: "default",
      });
      // No cerrar el diálogo automáticamente para que el usuario vea los resultados.
      // onOpenChange(false); 
    } else if (successCount > 0 && errorCount > 0) {
      toast({
        title: "Importación Parcial",
        description: `${successCount} movimiento(s) importado(s). ${errorCount} tuvieron errores. Revisa los detalles en el diálogo.`,
        variant: "default", 
      });
    } else if (successCount === 0 && errorCount > 0) {
      toast({
        title: "Error de Importación",
        description: `No se pudo importar ningún movimiento. ${errorCount} tuvieron errores. Revisa los detalles.`,
        variant: "destructive",
      });
    } else if (pendingTransactionsToImport === 0 && extractedTransactions.length === 0 && !processingError) {
        toast({
            title: "Sin Movimientos",
            description: "No se encontraron movimientos para importar en el PDF procesado.",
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
            Importar Movimientos desde PDF (Mercado Pago)
          </DialogTitle>
          <DialogDescription>
            Sube un archivo PDF con el resumen de cuenta de Mercado Pago para extraer e importar movimientos.
            Asegúrate que el PDF contenga la sección "DETALLE DE MOVIMIENTOS".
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
              <p className="text-muted-foreground">Procesando PDF y extrayendo texto...</p>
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
                Movimientos Extraídos - Revisa y Confirma
              </h3>
              <Alert variant="default" className="bg-sky-500/10 border-sky-500/30 text-sky-700 dark:text-sky-300">
                  <Info className="h-4 w-4 !text-sky-700 dark:!text-sky-300" />
                  <AlertTitle>Revisión Manual</AlertTitle>
                  <AlertDescription className="text-xs">
                      La asignación de categoría es automática pero genérica. Los ingresos por "Transferencia recibida" se marcan como "Cuota de Membresía". Podrás editarlos individualmente luego si es necesario.
                      El ID de miembro no se asigna automáticamente en esta importación.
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
                {extractedTransactions.length === 0 && <TableCaption>No se extrajeron movimientos del texto procesado.</TableCaption>}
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

        {!isProcessingPdf && !isImporting && extractedTransactions.length === 0 && (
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
