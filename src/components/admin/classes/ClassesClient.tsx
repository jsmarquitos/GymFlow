
"use client";

import { useState } from "react";
import type { ClassSchedule } from "@/types";
import { Button } from "@/components/ui/button";
import { Loader2, PlusCircle } from "lucide-react"; // Added Loader2
import { ClassesTable } from "./ClassesTable";
import { ClassFormDialog } from "./ClassFormDialog";
import { ClassBookingsDialog } from "./ClassBookingsDialog";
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
import { useClassSchedules } from "@/hooks/useClassSchedules"; // Import useClassSchedules
import { useToast } from "@/hooks/use-toast";

export function ClassesClient() {
  const { 
    classes, 
    addClass, 
    updateClass, 
    deleteClass: deleteClassFromContext,
    isLoading: isLoadingContext 
  } = useClassSchedules();
  const { toast } = useToast();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassSchedule | null>(null);
  const [deletingClassId, setDeletingClassId] = useState<string | null>(null);
  const [viewingBookingsFor, setViewingBookingsFor] = useState<{ id: string, name: string } | null>(null);

  const handleAddClass = async (newClassData: Omit<ClassSchedule, 'id'>) => {
    try {
      await addClass(newClassData);
      toast({ title: "Clase Añadida", description: `La clase "${newClassData.name}" ha sido creada.` });
    } catch (e) {
       // Error is already toasted in the context
    }
  };

  const handleUpdateClass = async (updatedClassData: ClassSchedule) => {
    try {
      await updateClass(updatedClassData);
      toast({ title: "Clase Actualizada", description: `La clase "${updatedClassData.name}" ha sido actualizada.` });
    } catch(e) {
      // Error is already toasted in the context, no need to toast again.
      console.error("Failed to update class from client component", e);
    }
  };

  const handleDeleteClass = () => {
    if (deletingClassId) {
      const classToDelete = classes.find(c => c.id === deletingClassId);
      deleteClassFromContext(deletingClassId);
      setDeletingClassId(null);
      if (classToDelete) {
        toast({ title: "Clase Eliminada", description: `La clase "${classToDelete.name}" ha sido eliminada.`, variant: "destructive" });
      }
    }
  };

  const openFormForEdit = (classItem: ClassSchedule) => {
    setEditingClass(classItem);
    setIsFormOpen(true);
  };

  const openFormForAdd = () => {
    setEditingClass(null);
    setIsFormOpen(true);
  };
  
  const openDeleteConfirm = (classId: string) => {
    setDeletingClassId(classId);
  };

  const openBookingsDialog = (classItem: ClassSchedule) => {
    setViewingBookingsFor({ id: classItem.id, name: classItem.name });
  };

  if (isLoadingContext) {
    return (
      <div className="flex justify-center items-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Cargando clases...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openFormForAdd}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Añadir Clase
        </Button>
      </div>
      
      <ClassesTable
        classes={classes}
        onEdit={openFormForEdit}
        onDelete={openDeleteConfirm}
        onViewBookings={openBookingsDialog}
      />

      <ClassFormDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        classItem={editingClass}
        onSubmit={editingClass ? handleUpdateClass : handleAddClass}
      />

      <ClassBookingsDialog
        isOpen={!!viewingBookingsFor}
        onOpenChange={(isOpen) => !isOpen && setViewingBookingsFor(null)}
        classId={viewingBookingsFor?.id || null}
        className={viewingBookingsFor?.name || null}
      />

      <AlertDialog open={!!deletingClassId} onOpenChange={(isOpen) => !isOpen && setDeletingClassId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Esto eliminará permanentemente la clase.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeletingClassId(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteClass} className="bg-destructive hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
