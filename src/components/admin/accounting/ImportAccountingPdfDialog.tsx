
"use client";

import React, { useState, useCallback, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, UploadCloud, FileText, AlertTriangle, CheckCircle, Info, CalendarIcon } from 'lucide-react';
import type { AccountingEntry, TransactionType } from '@/types';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form"; // Added FormDescription
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/lib/constants';


// Simplified schema for data extracted from PDF for confirmation
const pdfImportFormSchema = z.object({
  date: z.date({ required_error: "La fecha es requerida." }),
  description: z.string().min(3, "La descripción es requerida.").max(200),
  // operationId: z.string().min(1, "El ID de operación es requerido.").max(100), // Assuming this might be supplier invoice or internal ref
  supplierOrInvoice: z.string().max(100).optional().nullable(), // Combines supplier and invoice for simplicity
  amount: z.coerce.number().min(0.01, "El monto debe ser mayor a cero."),
  type: z.enum(['Ingreso', 'Gasto'], { required_error: "El tipo de transacción es requerido." }),
  category: z.string().min(1, "La categoría es requerida."),
});

type PdfImportFormValues = z.infer<typeof pdfImportFormSchema>;

interface ImportAccountingPdfDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSubmit: (data: Omit<AccountingEntry, 'id' | 'memberName' | 'relatedPaymentId'>) => void;
}

export function ImportAccountingPdfDialog({ isOpen, onOpenChange, onSubmit }: ImportAccountingPdfDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isProcessingPdf, setIsProcessingPdf] = useState(false);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const [showConfirmationForm, setShowConfirmationForm] = useState(false);

  const form = useForm<PdfImportFormValues>({
    resolver: zodResolver(pdfImportFormSchema),
    defaultValues: {
      date: new Date(),
      description: "",
      supplierOrInvoice: "",
      amount: 0,
      type: "Gasto",
      category: EXPENSE_CATEGORIES[0],
    },
  });
  
  const transactionType = form.watch("type");

  const resetDialog = useCallback(() => {
    setSelectedFile(null);
    setIsProcessingPdf(false);
    setProcessingError(null);
    setShowConfirmationForm(false);
    form.reset({
      date: new Date(),
      description: "",
      supplierOrInvoice: "",
      amount: 0,
      type: "Gasto",
      category: EXPENSE_CATEGORIES[0],
    });
  }, [form]);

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
        // Automatically try to process if a file is selected
        processPdfForAccounting(file); 
      } else {
        setSelectedFile(null);
        setProcessingError("Por favor, selecciona un archivo PDF.");
        setShowConfirmationForm(false);
      }
    } else {
      setSelectedFile(null);
      setShowConfirmationForm(false);
    }
  };

  const processPdfForAccounting = async (file: File) => {
    if (!file) return;
    setIsProcessingPdf(true);
    setProcessingError(null);
    setShowConfirmationForm(false);

    // ** SIMULATED PDF PROCESSING AND AI EXTRACTION **
    // In a real implementation:
    // 1. Use a library like pdf.js to extract text from the PDF.
    //    const textContent = await extractTextFromPdf(file);
    // 2. Send this textContent to a Genkit flow designed to extract structured data.
    //    const { дата, description, operationId, amount } = await genkitFlowForPdfExtraction(textContent);
    // 3. Populate the form with the extracted data.
    //    form.setValue('date', parseISO(data)); // ensure date parsing
    //    form.setValue('description', description);
    //    form.setValue('supplierOrInvoice', operationId); // Example mapping
    //    form.setValue('amount', amount);
    //    form.setValue('type', amount > 0 ? 'Ingreso' : 'Gasto'); // Example logic
    // For now, we'll use placeholder/dummy data after a short delay.

    await new Promise(resolve => setTimeout(resolve, 1500)); // Simulate processing time

    // Example: Simulate extraction failure sometimes
    if (file.name.toLowerCase().includes("error")) {
        setProcessingError("Simulación: Error al procesar el PDF. No se pudo extraer información.");
        setIsProcessingPdf(false);
        return;
    }

    // Simulate successful extraction with dummy data
    form.reset({
      date: new Date(),
      description: `Factura de ${file.name.replace('.pdf', '')}`,
      supplierOrInvoice: `OP-PDF-${Math.floor(Math.random() * 10000)}`,
      amount: parseFloat((Math.random() * 500).toFixed(2)),
      type: "Gasto", // Default to Gasto, user can change
      category: EXPENSE_CATEGORIES[0],
    });
    
    setShowConfirmationForm(true);
    setIsProcessingPdf(false);
  };

  const handleConfirmImport: SubmitHandler<PdfImportFormValues> = (data) => {
    const accountingEntryData: Omit<AccountingEntry, 'id' | 'memberName' | 'relatedPaymentId'> = {
      date: format(data.date, "yyyy-MM-dd"),
      type: data.type,
      category: data.category, 
      description: data.description,
      amount: data.amount,
      supplier: data.type === 'Gasto' ? data.supplierOrInvoice : null,
      invoiceNumber: data.type === 'Gasto' ? data.supplierOrInvoice : null, // Or map differently if needed
      notes: `Importado desde PDF: ${selectedFile?.name || 'Desconocido'}. ID operación original (si aplica): ${data.supplierOrInvoice || 'N/A'}`,
      memberId: null, // PDF import likely won't have memberId unless AI is very good or tied to other systems
    };
    onSubmit(accountingEntryData);
    onOpenChange(false); // Close dialog after successful submission
  };
  
  const categoryOptions = transactionType === "Ingreso" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
   useEffect(() => {
    if (transactionType === "Ingreso" && !INCOME_CATEGORIES.includes(form.getValues("category"))) {
      form.setValue("category", INCOME_CATEGORIES[0]);
    } else if (transactionType === "Gasto" && !EXPENSE_CATEGORIES.includes(form.getValues("category"))) {
      form.setValue("category", EXPENSE_CATEGORIES[0]);
    }
  }, [transactionType, form]);


  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <UploadCloud className="mr-2 h-6 w-6 text-primary" />
            Importar Movimiento desde PDF
          </DialogTitle>
          <DialogDescription>
            Sube un archivo PDF para extraer información y registrar un movimiento contable.
            La extracción de datos es una simulación en esta versión.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 flex-grow overflow-y-auto space-y-4 pr-2">
          <div className="space-y-2">
            <Label htmlFor="pdf-accounting-file">Seleccionar Archivo PDF</Label>
            <Input
              id="pdf-accounting-file"
              type="file"
              accept="application/pdf"
              onChange={handleFileChange}
              disabled={isProcessingPdf || showConfirmationForm}
              className="file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
            />
            {selectedFile && <p className="text-xs text-muted-foreground">Archivo: {selectedFile.name}</p>}
          </div>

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
          
          {showConfirmationForm && selectedFile && (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleConfirmImport)} className="space-y-4 pt-4 border-t">
                <h3 className="text-md font-semibold text-primary">Confirmar Datos Extraídos (Simulado)</h3>
                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fecha</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant={"outline"} className={cn("w-full justify-start text-left font-normal",!field.value && "text-muted-foreground")}>
                              {field.value ? format(field.value, "PPP", { locale: es }) : <span>Elige una fecha</span>}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus/>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Descripción</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name="supplierOrInvoice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ID Operación / Proveedor / N° Factura</FormLabel>
                      <FormControl><Input placeholder="Ej: INV-123 o Proveedor S.A." {...field} value={field.value || ''} /></FormControl>
                       <FormDescription>Identificador único de la operación o nombre del proveedor.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Monto</FormLabel>
                      <FormControl><Input type="number" step="0.01" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-4">
                 <FormField
                    control={form.control}
                    name="type"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tipo</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="Ingreso">Ingreso</SelectItem>
                            <SelectItem value="Gasto">Gasto</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Categoría</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                           <FormControl><SelectTrigger><SelectValue placeholder="Elige una categoría"/></SelectTrigger></FormControl>
                           <SelectContent>
                            {categoryOptions.map(cat => (
                              <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                            ))}
                           </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                 <Alert variant="default" className="bg-sky-500/10 border-sky-500/30 text-sky-700 dark:text-sky-300">
                    <Info className="h-4 w-4 !text-sky-700 dark:!text-sky-300" />
                    <AlertTitle>Revisión Manual</AlertTitle>
                    <AlertDescription className="text-xs">
                        Por favor, revisa y ajusta los campos Tipo y Categoría según corresponda para este movimiento.
                        La información de Proveedor/N° Factura se asignará basada en si es un Gasto.
                    </AlertDescription>
                </Alert>

                <DialogFooter className="pt-6">
                  <Button type="button" variant="outline" onClick={() => setShowConfirmationForm(false)}>Volver a Cargar PDF</Button>
                  <Button type="submit">
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Confirmar e Importar Movimiento
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          )}
        </div>

        {!showConfirmationForm && (
          <DialogFooter className="border-t pt-4">
            <DialogClose asChild>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
            </DialogClose>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

