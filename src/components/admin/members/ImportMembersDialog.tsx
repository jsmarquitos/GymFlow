
"use client";

import React, { useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, UploadCloud, FileText, AlertTriangle, CheckCircle, Download } from 'lucide-react'; // Added Download icon
import type { AdminMember } from '@/types';

interface ImportMembersDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onImportFile: (file: File) => Promise<{ successCount: number; errorCount: number; errors: { row: number; message: string; data: any }[] }>;
}

export interface ImportResult {
  successCount: number;
  errorCount: number;
  errors: { row: number; message: string; data: any }[];
}

const EXPECTED_CSV_COLUMNS = "name,email,dni,joinDate,status,subscriptionPlanId,phone,hierarchyId,primaryMemberId";
const CSV_TEMPLATE_FILENAME = "plantilla_importacion_miembros.csv";

export function ImportMembersDialog({ isOpen, onOpenChange, onImportFile }: ImportMembersDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      setSelectedFile(event.target.files[0]);
      setImportResult(null); // Reset previous results
    } else {
      setSelectedFile(null);
    }
  };

  const handleProcessFile = async () => {
    if (!selectedFile) return;
    setIsProcessing(true);
    setImportResult(null);
    try {
      const result = await onImportFile(selectedFile);
      setImportResult(result);
    } catch (error) {
      console.error("Error during file import processing in dialog:", error);
      setImportResult({ successCount: 0, errorCount: 0, errors: [{ row: 0, message: "Error inesperado al procesar el archivo.", data: {} }] });
    }
    setIsProcessing(false);
  };

  const closeDialog = () => {
    setSelectedFile(null);
    setImportResult(null);
    setIsProcessing(false);
    onOpenChange(false);
  };

  const handleDownloadTemplate = () => {
    const csvContent = EXPECTED_CSV_COLUMNS;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", CSV_TEMPLATE_FILENAME);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  };
  

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) closeDialog(); else onOpenChange(true); }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <UploadCloud className="mr-2 h-6 w-6 text-primary" />
            Importar Miembros Masivamente
          </DialogTitle>
          <DialogDescription>
            Sube un archivo CSV o Excel (.xlsx, .xls) para añadir múltiples miembros a la vez.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 flex-grow overflow-y-auto space-y-6 pr-2">
          <div className="space-y-2">
            <Label htmlFor="member-import-file">Seleccionar Archivo</Label>
            <div className="flex items-center gap-2">
              <Input
                id="member-import-file"
                type="file"
                accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                onChange={handleFileChange}
                disabled={isProcessing}
                className="flex-grow file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadTemplate}
                title="Descargar plantilla CSV"
              >
                <Download className="mr-2 h-4 w-4" />
                Plantilla
              </Button>
            </div>
            {selectedFile && <p className="text-xs text-muted-foreground">Archivo seleccionado: {selectedFile.name}</p>}
          </div>

          <Alert variant="default" className="bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-300">
            <FileText className="h-5 w-5 !text-blue-700 dark:!text-blue-300" />
            <AlertTitle className="font-semibold">Instrucciones para el Archivo</AlertTitle>
            <AlertDescription className="text-xs space-y-1 mt-1">
              <p>El archivo debe tener una fila de encabezado con los siguientes nombres de columna (en orden o no, pero los nombres deben coincidir):</p>
              <code className="block bg-muted p-1.5 rounded text-xs font-mono">{EXPECTED_CSV_COLUMNS}</code>
              <p><strong>Campos obligatorios:</strong> name, email, dni, joinDate, status. `subscriptionPlanId` es obligatorio si no es adherente.</p>
              <p><strong>Formato de fecha:</strong> YYYY-MM-DD para `joinDate`.</p>
              <p><strong>Valores para `status`:</strong> Activo, Inactivo, Suspendido.</p>
              <p><strong>`primaryMemberId`:</strong> Usar el DNI del miembro titular si este es un adherente.</p>
              <p>Asegúrate de que los `subscriptionPlanId` y `hierarchyId` correspondan a IDs existentes en el sistema.</p>
              <p className="font-semibold mt-1">La importación de Excel (.xlsx, .xls) está soportada, pero se recomienda CSV para mayor simplicidad y evitar problemas de formato.</p>
            </AlertDescription>
          </Alert>

          {importResult && (
            <div className="space-y-3">
              <h3 className="font-semibold text-lg">Resultados de la Importación:</h3>
              <div className="flex gap-4">
                {importResult.successCount > 0 && (
                    <Alert variant="default" className="bg-green-500/10 border-green-500/30 text-green-700 dark:text-green-300 flex-1">
                        <CheckCircle className="h-5 w-5 !text-green-700 dark:!text-green-300" />
                        <AlertTitle>Éxito</AlertTitle>
                        <AlertDescription>{importResult.successCount} miembro(s) importado(s) correctamente.</AlertDescription>
                    </Alert>
                )}
                {importResult.errorCount > 0 && (
                    <Alert variant="destructive" className="flex-1">
                        <AlertTriangle className="h-5 w-5" />
                        <AlertTitle>Errores</AlertTitle>
                        <AlertDescription>{importResult.errorCount} miembro(s) no pudieron ser importado(s).</AlertDescription>
                    </Alert>
                )}
              </div>

              {importResult.errors.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Detalles de errores:</p>
                  <ScrollArea className="h-40 rounded-md border p-2">
                    <ul className="text-xs space-y-1.5">
                      {importResult.errors.map((err, index) => (
                        <li key={index} className="p-1.5 bg-destructive/5 rounded">
                          Fila {err.row + 2}: {err.message} <br />
                          <span className="text-muted-foreground text-[0.7rem] truncate block">Datos: {JSON.stringify(err.data)}</span>
                        </li>
                      ))}
                    </ul>
                  </ScrollArea>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="border-t pt-4">
          <DialogClose asChild>
            <Button type="button" variant="outline" onClick={closeDialog} disabled={isProcessing}>
              {importResult ? "Cerrar" : "Cancelar"}
            </Button>
          </DialogClose>
          <Button
            type="button"
            onClick={handleProcessFile}
            disabled={!selectedFile || isProcessing}
            className="min-w-[150px]"
          >
            {isProcessing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Procesando...
              </>
            ) : (
              "Procesar Archivo"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

