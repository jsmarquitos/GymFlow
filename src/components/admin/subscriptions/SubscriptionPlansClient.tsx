
"use client";

import { useState } from "react";
import type { SubscriptionPlan } from "@/types";
import { Button } from "@/components/ui/button";
import { Loader2, PlusCircle } from "lucide-react"; // Added Loader2
import { SubscriptionPlanCard } from "./SubscriptionPlanCard";
import { SubscriptionPlanFormDialog } from "./SubscriptionPlanFormDialog";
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
import { useSubscriptionPlans } from "@/hooks/useSubscriptionPlans"; // Import useSubscriptionPlans
import { useToast } from "@/hooks/use-toast";

export function SubscriptionPlansClient() {
  const { 
    plans, 
    addPlan, 
    updatePlan, 
    deletePlan: deletePlanFromContext, 
    isLoading: isLoadingContext 
  } = useSubscriptionPlans();
  const { toast } = useToast();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);

  const handleAddPlanSubmit = async (planData: Omit<SubscriptionPlan, 'id'>) => {
    await addPlan(planData);
    toast({ title: "Plan Añadido", description: `El plan "${planData.name}" ha sido creado.` });
  };

  const handleUpdatePlanSubmit = async (updatedPlanData: SubscriptionPlan) => {
    await updatePlan(updatedPlanData);
    toast({ title: "Plan Actualizado", description: `El plan "${updatedPlanData.name}" ha sido actualizado.` });
  };

  const handleDeletePlan = async () => {
    if (deletingPlanId) {
      const planToDelete = plans.find(p => p.id === deletingPlanId);
      await deletePlanFromContext(deletingPlanId);
      setDeletingPlanId(null);
      if (planToDelete) {
        toast({ title: "Plan Eliminado", description: `El plan "${planToDelete.name}" ha sido eliminado.`, variant: "destructive" });
      }
    }
  };

  const openFormForEdit = (plan: SubscriptionPlan) => {
    setEditingPlan(plan);
    setIsFormOpen(true);
  };

  const openFormForAdd = () => {
    setEditingPlan(null);
    setIsFormOpen(true);
  };
  
  const openDeleteConfirm = (planId: string) => {
    setDeletingPlanId(planId);
  };

  if (isLoadingContext) {
    return (
      <div className="flex justify-center items-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Cargando planes...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openFormForAdd}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Añadir Plan
        </Button>
      </div>
      
      {plans.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plans.map(plan => (
            <SubscriptionPlanCard 
              key={plan.id} 
              plan={plan} 
              onEdit={() => openFormForEdit(plan)}
              onDelete={() => openDeleteConfirm(plan.id)}
            />
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground text-center py-8">No hay planes de suscripción definidos.</p>
      )}

      <SubscriptionPlanFormDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        plan={editingPlan}
        onSubmit={editingPlan ? handleUpdatePlanSubmit : handleAddPlanSubmit}
      />

      <AlertDialog open={!!deletingPlanId} onOpenChange={(isOpen) => !isOpen && setDeletingPlanId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Esto eliminará permanentemente el plan de suscripción.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeletingPlanId(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeletePlan} className="bg-destructive hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
