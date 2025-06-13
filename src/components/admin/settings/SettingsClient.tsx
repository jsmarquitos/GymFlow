
"use client";

import type { GymSettings } from "@/types";
import { SettingsForm } from "./SettingsForm";
import { useToast } from "@/hooks/use-toast";
import { useGymSettings } from "@/hooks/useGymSettings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { HierarchyClient } from "@/components/admin/hierarchies/HierarchyClient";
import { Separator } from "@/components/ui/separator";

export function SettingsClient() {
  const { settings, updateSettings, isLoading: isLoadingGymSettings } = useGymSettings();
  // HierarchyClient has its own internal loading state from useHierarchyLevels
  const { toast } = useToast();

  const handleSubmitGymSettings = async (updatedSettingsData: GymSettings) => { // Marcar como async
    await updateSettings(updatedSettingsData); // Esperar la actualización
    toast({
      title: "Configuración Guardada",
      description: "Los datos generales del gimnasio han sido actualizados en Firestore.", // Mensaje actualizado
      variant: "default",
    });
  };

  if (isLoadingGymSettings || !settings) {
    return (
      <div className="flex justify-center items-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Cargando configuración del gimnasio desde Firestore...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Editar Información del Gimnasio</CardTitle>
          <CardDescription>
            Modifica los datos que se mostrarán públicamente sobre tu gimnasio. Estos datos se guardan en Firestore.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SettingsForm currentSettings={settings} onSubmit={handleSubmitGymSettings} />
        </CardContent>
      </Card>

      <Separator className="my-8" />

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Gestión de Jerarquías de Miembros</CardTitle>
          <CardDescription>
            Define los niveles de jerarquía para clasificar a los miembros del gimnasio. Estos datos se guardan en Firestore.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <HierarchyClient />
        </CardContent>
      </Card>
    </div>
  );
}

