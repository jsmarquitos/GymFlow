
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
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/build/pdf.mjs';


// Represents a single extracted transaction before full validation/typing for AccountingEntry
interface ExtractedTransaction {
  originalIndex: number;
  date: string; // DD-MM-YYYY from PDF
  description: string;
  operationId: string | null; // Can be null if not found
  amount: number; // Raw numeric amount, positive for income, negative for expense
  status: 'pending' | 'imported' | 'error';
  error?: string;
}

interface ImportAccountingPdfDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSubmit: (data: Omit<AccountingEntry, 'id' | 'memberName' | 'relatedPaymentId'>) => Promise<void>;
}

const PDF_JS_WORKER_VERSION = '4.2.67';
GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDF_JS_WORKER_VERSION}/pdf.worker.mjs`;


const parseAmount = (amountStr: string): number => {
  const cleaned = amountStr.replace(/\$\s*/g, '').replace(/\./g, '').replace(/,/g, '.');
  return parseFloat(cleaned);
};

const parseRawTextToTransactions = (rawText: string): ExtractedTransaction[] => {
  const transactions: ExtractedTransaction[] = [];
  const pageContents = rawText.split('\n').filter(pc => pc.trim() !== ''); // Split by newline for each page's text
  let processingMovements = false;
  let originalIndexCounter = 0;

  // Regex to capture date, the full text between date and amount, and the amount
  const transactionRegexGlobal = /(\d{2}-\d{2}-\d{4})\s+(.+?)\s+\$?([-+]?\s*\d{1,3}(?:\.\d{3})*,\d{2})/g;
  const opIdExplicitRegex = /Operacion Nro:\s*([\w.-]+)/i;

  for (const pageContent of pageContents) {
    let textToSearchOnPage = pageContent;

    if (!processingMovements) {
      const detailIndex = pageContent.toUpperCase().indexOf("DETALLE DE MOVIMIENTOS");
      if (detailIndex !== -1) {
        processingMovements = true;
        textToSearchOnPage = pageContent.substring(detailIndex + "DETALLE DE MOVIMIENTOS".length);
      } else {
        continue; 
      }
    }
    
    if (!textToSearchOnPage.trim()) {
        continue;
    }

    let match;
    while ((match = transactionRegexGlobal.exec(textToSearchOnPage)) !== null) {
      const [, dateStr, capturedDescriptionWithPossibleId, amountStr] = match;
      try {
        const amount = parseAmount(amountStr);
        
        let finalDescription = capturedDescriptionWithPossibleId.trim();
        let finalOperationId = null;

        const opIdExplicitMatch = finalDescription.match(opIdExplicitRegex);
        if (opIdExplicitMatch && opIdExplicitMatch[1]) {
          finalOperationId = opIdExplicitMatch[1].trim().replace(/\$$/, "").trim();
          finalDescription = finalDescription.replace(opIdExplicitRegex, '').trim();
        } else {
          // Fallback logic for IDs not prefixed by "Operacion Nro:"
          // Attempt to find an ID at the end of the description block
          // Regex: (Description Part) (optional space) (ID Part) (optional space and $)
          const generalIdPattern = /^(.*?)\s*(\b[A-Za-z0-9-]*\d{4,}[A-Za-z0-9-]*\b)\s*\$?$/;
          const generalIdMatch = finalDescription.match(generalIdPattern);

          if (generalIdMatch && generalIdMatch[2]) {
            let potentialId = generalIdMatch[2].trim().replace(/\$$/, "").trim();
            let potentialDesc = (generalIdMatch[1] || '').trim();

            if (potentialId.length >= 6) { // Only consider IDs of reasonable length
              // Now, check if potentialId is of the form "NamePartNumericIDPart"
              // e.g., "Calvo113158265257"
              const splitNameFromIdRegex = /^([A-Za-z\s.'-]+?)(\d{6,}[A-Za-z0-9-]*)$/;
              const splitMatch = potentialId.match(splitNameFromIdRegex);

              if (splitMatch && splitMatch[1] && splitMatch[2]) {
                // Example: potentialId="Calvo123", splitMatch[1]="Calvo", splitMatch[2]="123"
                const namePart = splitMatch[1].trim();
                finalOperationId = splitMatch[2].trim();
                // Append namePart to potentialDesc
                finalDescription = potentialDesc ? `${potentialDesc} ${namePart}`.trim() : namePart;
              } else {
                // potentialId does not fit "NameNumericID" pattern (e.g., it's purely numeric or alphanumeric ID)
                finalOperationId = potentialId;
                finalDescription = potentialDesc;
              }
            } else {
              // potentialId is too short, assume it's part of the description
              // finalDescription remains as is, finalOperationId remains null from this branch
            }
          }
          // If no pattern matched, finalDescription is the full captured text, finalOperationId is null
        }
        
        finalDescription = finalDescription.replace(/\s{2,}/g, ' ').trim();

        transactions.push({
          originalIndex: originalIndexCounter++,
          date: dateStr.trim(),
          description: finalDescription,
          operationId: finalOperationId,
          amount: amount,
          status: 'pending',
        });
      } catch (e) {
        console.warn("Error parsing amount or line fragment:", match[0], e);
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
        const loadingTask = getDocument({ data: typedArray });
        const pdfDoc = await loadingTask.promise;
        let fullTextContentAggregated = ""; // To hold text from all pages, separated by newlines

        for (let i = 1; i <= pdfDoc.numPages; i++) {
          const page = await pdfDoc.getPage(i);
          const textContent = await page.getTextContent();
          // Join items with spaces, then add a newline for the page break.
          const pageText = textContent.items.map((item: any) => (item as { str: string }).str).join(' ');
          fullTextContentAggregated += pageText + "\n"; 
        }
        // Replace multiple spaces/newlines with single ones for cleaner parsing
        fullTextContentAggregated = fullTextContentAggregated.replace(/\s\s+/g, ' ').trim();

        const parsedTransactions = parseRawTextToTransactions(fullTextContentAggregated);
        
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
        let baseDescription = transaction.description; 
        const lowerBaseDesc = baseDescription.toLowerCase();

        if (type === 'Ingreso') {
          if (lowerBaseDesc.includes("transferencia recibida")) {
            category = INCOME_CATEGORIES[0]; 
            const fromKeyword = " de ";
            const fromIndex = lowerBaseDesc.indexOf(fromKeyword);
             if(lowerBaseDesc.startsWith("transferencia recibida") && fromIndex > -1 && (fromIndex + fromKeyword.length < baseDescription.length)) {
                supplier = baseDescription.substring(fromIndex + fromKeyword.length).trim();
            } else if (!lowerBaseDesc.startsWith("transferencia recibida") && baseDescription.trim() !== "") {
                // If "transferencia recibida" is not at the start, the whole description might be the supplier
                supplier = baseDescription.trim();
            }
          } else if (lowerBaseDesc.includes("ingresaste dinero")) {
            category = INCOME_CATEGORIES[4]; // Otro Ingreso or specific type
            // Potentially extract source if available in description
            supplier = "Ingreso Propio"; // Example
          }
           else {
            category = INCOME_CATEGORIES[4]; 
            supplier = baseDescription.trim() || null; // Use full description as supplier if no specific pattern
          }
        } else { // Gasto
          if (lowerBaseDesc.startsWith("transferencia enviada ")) {
            supplier = baseDescription.substring("transferencia enviada ".length).trim();
            category = EXPENSE_CATEGORIES[7]; 
            baseDescription = "Transferencia enviada"; 
          } else if (lowerBaseDesc.startsWith("pago de servicios ")) {
             supplier = baseDescription.substring("pago de servicios ".length).trim();
             category = EXPENSE_CATEGORIES[1]; 
             baseDescription = "Pago de servicios";
          } else if (lowerBaseDesc.startsWith("débito automático ")) {
            supplier = baseDescription.substring("débito automático ".length).trim();
            category = EXPENSE_CATEGORIES[7]; 
            baseDescription = "Débito automático";
          } else {
            category = EXPENSE_CATEGORIES[7]; 
            supplier = baseDescription.trim() || null;
          }
        }

        const accountingEntryData: Omit<AccountingEntry, 'id' | 'memberName' | 'relatedPaymentId'> = {
          date: formattedDate,
          type: type,
          category: category,
          description: baseDescription, 
          amount: Math.abs(transaction.amount),
          supplier: supplier,
          invoiceNumber: transaction.operationId, 
          notes: `Importado desde PDF: ${selectedFile?.name || 'Desconocido'}${transaction.operationId ? `. ID Op PDF: ${transaction.operationId}` : ''}`,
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
      if (successCount === pendingTransactionsToImport) {
         onOpenChange(false);
      }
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
                      La asignación de categoría y proveedor es automática pero genérica. Podrás editarlos individualmente luego si es necesario.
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
                    {extractedTransactions.map((tx) => (
                      <TableRow key={tx.originalIndex}>
                        <TableCell className="text-xs">{tx.date}</TableCell>
                        <TableCell className="text-xs max-w-[200px] truncate" title={tx.description}>{tx.description}</TableCell>
                        <TableCell className="text-xs font-mono">{tx.operationId || "N/A"}</TableCell>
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
