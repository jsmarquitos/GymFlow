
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
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/build/pdf.mjs'; // Changed import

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

const PDF_JS_WORKER_VERSION = '4.2.67'; // Match the installed pdfjs-dist version
// Configure the worker for pdf.js. This is essential.
// Make sure to use the correct version in the URL.
GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDF_JS_WORKER_VERSION}/pdf.worker.mjs`;


const parseAmount = (amountStr: string): number => {
  const cleaned = amountStr.replace(/\$\s*/g, '').replace(/\./g, '').replace(/,/g, '.');
  return parseFloat(cleaned);
};

const parseRawTextToTransactions = (rawText: string): ExtractedTransaction[] => {
  const transactions: ExtractedTransaction[] = [];
  const lines = rawText.split('\n');
  let processingMovements = false;
  let originalIndexCounter = 0;
  // Regex: Fecha (dd-mm-yyyy), Descripción (captura todo hasta el ID), ID Operación (alfanumérico con guiones/puntos), Valor (con signo opcional, puntos miles, coma decimal)
  const transactionRegex = /^(\d{2}-\d{2}-\d{4})\s+(.+?)\s+([\w.-]+)\s+\$?([-+]?\s*\d{1,3}(?:\.\d{3})*,\d{2})$/;


  for (const line of lines) {
    const trimmedLine = line.trim();
    if (trimmedLine.toUpperCase().includes("DETALLE DE MOVIMIENTOS")) {
      processingMovements = true;
      continue;
    }
    if (!processingMovements || !trimmedLine) continue;

    // Attempt to match the transaction line
    const match = trimmedLine.match(transactionRegex);
    if (match) {
      const [, date, description, operationId, amountStr] = match;
      try {
        const amount = parseAmount(amountStr); // Use the existing parseAmount function
        transactions.push({
          originalIndex: originalIndexCounter++,
          date: date.trim(),
          description: description.trim(),
          operationId: operationId.trim(),
          amount: amount, // Amount can be positive or negative
          status: 'pending',
        });
      } catch (e) {
        console.warn("Error parsing amount for line:", trimmedLine, e);
        // Optionally add to transactions with an error status or skip
      }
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

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        if (!e.target?.result) {
          setProcessingError("Error al leer el archivo PDF.");
          setIsProcessingPdf(false);
          return;
        }
        const typedArray = new Uint8Array(e.target.result as ArrayBuffer);
        const loadingTask = getDocument({ data: typedArray }); // Use imported getDocument
        const pdfDoc = await loadingTask.promise;
        let fullText = "";

        for (let i = 1; i <= pdfDoc.numPages; i++) {
          const page = await pdfDoc.getPage(i);
          const textContent = await page.getTextContent();
          textContent.items.forEach((item: any) => { // item is of type TextItem
            fullText += item.str + " "; // Add space between items
          });
          fullText += "\n"; // Add newline after each page
        }

        const parsedTransactions = parseRawTextToTransactions(fullText);
        if (parsedTransactions.length === 0) {
           setProcessingError("No se encontraron movimientos válidos en el PDF o el formato no es reconocido. Asegúrate de que el PDF contenga 'DETALLE DE MOVIMIENTOS'.");
        }
        setExtractedTransactions(parsedTransactions);
        setIsProcessingPdf(false);
      };
      reader.onerror = () => {
        setProcessingError("Error al leer el archivo PDF.");
        setIsProcessingPdf(false);
      };
      reader.readAsArrayBuffer(file);

    } catch (error: any) {
      console.error("Error procesando PDF:", error);
      setProcessingError(`Error al procesar el PDF: ${error.message || "Error desconocido."}`);
      setIsProcessingPdf(false);
    }
  };

  const handleImportAllVerified = async () => {
    setIsImporting(true);
    let successCount = 0;
    let errorCount = 0;
    const updatedTransactions = [...extractedTransactions]; // Create a mutable copy
    const pendingTransactionsToImport = updatedTransactions.filter(tx => tx.status === 'pending').length;

    for (let i = 0; i < updatedTransactions.length; i++) {
      const transaction = updatedTransactions[i];
      if (transaction.status === 'imported' || transaction.status === 'error') continue; // Skip already processed

      try {
        const parsedDate = parse(transaction.date, "dd-MM-yyyy", new Date());
        if (!parsedDate || isNaN(parsedDate.getTime())) {
          throw new Error(`Fecha inválida en PDF: ${transaction.date}`);
        }
        const formattedDate = format(parsedDate, "yyyy-MM-dd");

        const type: TransactionType = transaction.amount >= 0 ? 'Ingreso' : 'Gasto';
        
        // Determine category and supplier based on description
        let category: string;
        let supplier: string | null = null;
        let description = transaction.description; // Use original description

        if (type === 'Ingreso') {
          if (description.toLowerCase().includes("transferencia recibida")) {
            category = INCOME_CATEGORIES[0]; // Cuota de Membresía (o el más apropiado)
          } else {
            category = INCOME_CATEGORIES[4]; // Otro Ingreso
          }
        } else { // Gasto
          const lowerDesc = description.toLowerCase();
          if (lowerDesc.startsWith("transferencia enviada ")) {
            // Attempt to extract supplier name after "transferencia enviada "
            supplier = description.substring("transferencia enviada ".length).trim();
            category = EXPENSE_CATEGORIES[7]; // Otro Gasto (o uno más específico si posible)
          } else if (lowerDesc.startsWith("pago de servicios ")) {
             supplier = description.substring("pago de servicios ".length).trim();
             category = EXPENSE_CATEGORIES[1]; // Servicios Públicos
          } else if (lowerDesc.startsWith("débito automático ")) {
            supplier = description.substring("débito automático ".length).trim();
            category = EXPENSE_CATEGORIES[7]; // Otro Gasto (o uno específico para débitos)
          }
          // Add more rules here if needed for other expense types
          else {
            category = EXPENSE_CATEGORIES[7]; // Default to Otro Gasto
          }
        }
        
        const accountingEntryData: Omit<AccountingEntry, 'id' | 'memberName' | 'relatedPaymentId'> = {
          date: formattedDate,
          type: type,
          category: category,
          description: description, // Use the original description from PDF
          amount: Math.abs(transaction.amount), // Amount is always positive, type defines income/expense
          supplier: supplier, // May be null if not applicable or not extracted
          invoiceNumber: transaction.operationId, // Use operationId as invoiceNumber
          notes: `Importado desde PDF: ${selectedFile?.name || 'Desconocido'}. Operación ID original: ${transaction.operationId}`,
          memberId: null, // Member ID cannot be reliably determined from this PDF structure
        };
        await onSubmit(accountingEntryData); // This is the call to addAccountingEntry in AccountingClient
        updatedTransactions[i] = { ...transaction, status: 'imported' };
        successCount++;
      } catch (e: any) {
        console.error("Error importing transaction:", transaction, e);
        updatedTransactions[i] = { ...transaction, status: 'error', error: e.message || "Error desconocido durante la importación." };
        errorCount++;
      }
    }
    setExtractedTransactions(updatedTransactions); // Update state with new statuses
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
      // Optionally close dialog if all successful: onOpenChange(false);
    } else if (successCount > 0 && errorCount > 0) {
      toast({
        title: "Importación Parcial",
        description: `${successCount} movimiento(s) importado(s). ${errorCount} tuvieron errores. Revisa los detalles en el diálogo.`,
        variant: "default", // Use default variant for partial success to be less alarming than "destructive"
      });
    } else if (successCount === 0 && errorCount > 0) {
      toast({
        title: "Error de Importación",
        description: `No se pudo importar ningún movimiento. ${errorCount} tuvieron errores. Revisa los detalles.`,
        variant: "destructive",
      });
    } else if (pendingTransactionsToImport === 0 && extractedTransactions.length === 0 && !processingError) {
        // This case handles when PDF is processed, no parsing errors, but no transactions found by parseRawTextToTransactions
        toast({
            title: "Sin Movimientos",
            description: "No se encontraron movimientos para importar en el PDF procesado.",
            variant: "default",
        });
    }
    // Do not close dialog if there were errors, so user can see them.
  };

  const getBadgeVariant = (status: ExtractedTransaction['status']) => {
    if (status === 'imported') return 'default'; // Typically green or primary
    if (status === 'error') return 'destructive';
    return 'secondary'; // For 'pending'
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
          {/* File input section - shown only if no transactions are loaded or not importing */}
          {!isImporting && extractedTransactions.length === 0 && (
            <div className="space-y-2">
              <Label htmlFor="pdf-accounting-file">Seleccionar Archivo PDF</Label>
              <Input
                id="pdf-accounting-file"
                type="file"
                accept="application/pdf"
                onChange={handleFileChange}
                disabled={isProcessingPdf || extractedTransactions.length > 0} // Disable if processing or if transactions already loaded to prevent re-triggering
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
          
          {/* Transactions table - shown if transactions are extracted */}
          {extractedTransactions.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-md font-semibold text-primary flex items-center">
                <ListChecks className="mr-2 h-5 w-5" />
                Movimientos Extraídos - Revisa y Confirma
              </h3>
              {/* Informational Alert about auto-categorization */}
              <Alert variant="default" className="bg-sky-500/10 border-sky-500/30 text-sky-700 dark:text-sky-300">
                  <Info className="h-4 w-4 !text-sky-700 dark:!text-sky-300" />
                  <AlertTitle>Revisión Manual</AlertTitle>
                  <AlertDescription className="text-xs">
                      La asignación de categoría es automática pero genérica. Los ingresos por "Transferencia recibida" se marcan como "Cuota de Membresía". Podrás editarlos individualmente luego si es necesario.
                      El ID de miembro no se asigna automáticamente en esta importación.
                  </AlertDescription>
              </Alert>
              <ScrollArea className="h-[calc(90vh - 400px)] border rounded-md"> {/* Adjust height as needed */}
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
                      <TableRow key={tx.originalIndex}>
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
                {extractedTransactions.length === 0 && !isProcessingPdf && <TableCaption>No se extrajeron movimientos del texto procesado. Verifica el contenido del PDF.</TableCaption>}
              </ScrollArea>

              {/* Footer for importing - shown only if transactions are loaded */}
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

        {/* Default footer - shown if no transactions are loaded and not processing/importing */}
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

