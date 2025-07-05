
"use client";

import { useState } from "react";
import type { HierarchyLevel } from "@/types";
import { Button } from "@/components/ui/button";
import { Loader2, PlusCircle } from "lucide-react";
import { HierarchyTable } from "./HierarchyTable";
import { HierarchyFormDialog } from "./HierarchyFormDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useHierarchyLevels } from "@/hooks/useHierarchyLevels";
import { useToast } from "@/hooks/use-toast";

export function HierarchyClient() {
  const { 
    hierarchyLevels, 
    addHierarchyLevel, 
    updateHierarchyLevel, 
    deleteHierarchyLevel,
    updateHierarchyOrder,
    isLoading 
  } = useHierarchyLevels();
  const { toast } = useToast();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingLevel, setEditingLevel] = useState<HierarchyLevel | null>(null);
  const [deletingLevelId, setDeletingLevelId] = useState<string | null>(null);

  const handleAddSubmit = (newLevelData: Pick<HierarchyLevel, 'name' | 'description'>) => {
    addHierarchyLevel(newLevelData);
    toast({ title: "Jerarquía Añadida", description: `El nivel "${newLevelData.name}" ha sido creado.` });
  };

  const handleUpdateSubmit = (updatedData: Pick<HierarchyLevel, 'name' | 'description'>) => {
    if (editingLevel) {
      updateHierarchyLevel(editingLevel.id, updatedData);
      toast({ title: "Jerarquía Actualizada", description: `El nivel "${editingLevel.name}" ha sido actualizado.` });
    }
  };
  
  const handleOrderChange = (orderedLevels: HierarchyLevel[]) => {
    updateHierarchyOrder(orderedLevels);
    toast({ title: "Orden Actualizado", description: `El nuevo orden de las jerarquías ha sido guardado.` });
  };

  const handleDelete = () => {
    if (deletingLevelId) {
      const levelToDelete = hierarchyLevels.find(level => level.id === deletingLevelId);
      deleteHierarchyLevel(deletingLevelId);
      setDeletingLevelId(null);
      if (levelToDelete) {
        toast({ title: "Jerarquía Eliminada", description: `El nivel "${levelToDelete.name}" ha sido eliminado.`, variant: "destructive" });
      }
    }
  };

  const openFormForEdit = (level: HierarchyLevel) => {
    setEditingLevel(level);
    setIsFormOpen(true);
  };

  const openFormForAdd = () => {
    setEditingLevel(null);
    setIsFormOpen(true);
  };

  const openDeleteConfirm = (levelId: string) => {
    setDeletingLevelId(levelId);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Cargando jerarquías...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openFormForAdd}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Añadir Nivel de Jerarquía
        </Button>
      </div>

      <HierarchyTable
        levels={hierarchyLevels}
        onEdit={openFormForEdit}
        onDelete={openDeleteConfirm}
        onOrderChange={handleOrderChange}
      />

      <HierarchyFormDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        level={editingLevel}
        onSubmit={editingLevel ? handleUpdateSubmit : handleAddSubmit}
      />

      <AlertDialog open={!!deletingLevelId} onOpenChange={(isOpen) => !isOpen && setDeletingLevelId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Esto eliminará permanentemente el nivel de jerarquía.
              Asegúrate de que ningún miembro esté asignado a este nivel antes de eliminarlo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeletingLevelId(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
