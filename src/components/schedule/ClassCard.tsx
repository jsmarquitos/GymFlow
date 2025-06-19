
"use client";

import Image from "next/image";
import type { ClassSchedule } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Users, Clock, CalendarDays, Info, UserCheck, ListChecks } from "lucide-react"; // Added ListChecks
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { getIconComponent } from "@/lib/icons";
import React, { useState } from "react"; // Import useState
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface ClassCardProps {
  classInfo: ClassSchedule;
  onBookClass: (classId: string, classToBook: ClassSchedule) => Promise<boolean>;
}

export function ClassCard({ classInfo, onBookClass }: ClassCardProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const IconComponent = getIconComponent(classInfo.iconName);

  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [successDialogMessage, setSuccessDialogMessage] = useState("");
  // State for showing registered members (to be implemented later)
  // const [showAttendeesDialog, setShowAttendeesDialog] = useState(false);


  const handleBooking = async () => {
    if (!user) {
      toast({
        title: "Acción Requerida",
        description: "Debes iniciar sesión para reservar una clase.",
        variant: "destructive",
        duration: 5000,
      });
      return;
    }

    if (user.role !== 'member') {
      toast({
        title: "Función no disponible",
        description: "Solo los miembros pueden reservar clases. Tu rol actual es: " + (user.role || "desconocido"),
        variant: "destructive",
        duration: 5000,
      });
      return;
    }
     if (!user.name) {
      toast({
        title: "Perfil Incompleto",
        description: "No se pudo obtener tu nombre para la reserva. Por favor, verifica tu perfil.",
        variant: "destructive",
        duration: 5000,
      });
      return;
    }

    if (classInfo.availableSlots <= 0) {
      toast({
        title: "Clase Completa",
        description: "No quedan cupos disponibles para esta clase.",
        variant: "destructive",
        duration: 5000,
      });
      return;
    }

    const bookingSuccessful = await onBookClass(classInfo.id, classInfo);

    if (bookingSuccessful) {
      setSuccessDialogMessage(`${user.name}, ¡has reservado tu lugar en ${classInfo.name} correctamente!`);
      setShowSuccessDialog(true);
    } else {
      // The error toast is now primarily handled by the context if the transaction fails.
      // This toast can serve as a fallback if the promise is false for other reasons.
      toast({
          title: "Error en la Reserva",
          description: "No se pudo completar tu reserva. Intenta de nuevo o contacta a recepción.",
          variant: "destructive",
          duration: 5000,
      });
    }
  };

  const canBook = user && user.role === 'member' && classInfo.availableSlots > 0;
  const buttonText =
    classInfo.availableSlots === 0 ? "Completo" :
    (user && user.role === 'member') ? "Reservar Clase" : "Reservar"; // Changed "Ver Detalles" to "Reservar"


  return (
    <>
      <Card className="flex flex-col h-full overflow-hidden shadow-lg hover:shadow-xl transition-shadow duration-300">
        {classInfo.imageUrl && (
          <div className="relative w-full h-48">
            <Image
              src={classInfo.imageUrl}
              alt={classInfo.name}
              layout="fill"
              objectFit="cover"
              data-ai-hint={classInfo.name.toLowerCase().split(" ").slice(0,2).join(" ") || "fitness class"}
            />
          </div>
        )}
        <CardHeader>
          <CardTitle className="flex items-center text-xl">
            <IconComponent className="mr-2 h-6 w-6 text-primary" />
            {classInfo.name}
          </CardTitle>
          <CardDescription>
            Impartida por: {classInfo.instructor}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex-grow space-y-3">
          <div className="flex items-center text-sm text-muted-foreground">
            <CalendarDays className="mr-2 h-4 w-4" />
            <span>{classInfo.time}</span>
          </div>
          <div className="flex items-center text-sm text-muted-foreground">
            <Clock className="mr-2 h-4 w-4" />
            <span>{classInfo.duration}</span>
          </div>
          <div className="flex items-center text-sm text-muted-foreground">
            <Users className="mr-2 h-4 w-4" />
            <span>{classInfo.availableSlots} / {classInfo.totalSlots} cupos disponibles</span>
          </div>
          <div className="flex items-center space-x-2">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="link" size="sm" className="p-0 h-auto text-accent hover:text-accent/80">
                  <Info className="mr-1 h-4 w-4" /> Ver Descripción
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{classInfo.name} - Descripción</AlertDialogTitle>
                  <AlertDialogDescription className="max-h-60 overflow-y-auto py-2">
                    {classInfo.description || "No hay descripción disponible para esta clase."}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cerrar</AlertDialogCancel>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            {/* Placeholder for "View Attendees" button - to be implemented
            <Button variant="link" size="sm" className="p-0 h-auto text-accent hover:text-accent/80" onClick={() => setShowAttendeesDialog(true)}>
              <ListChecks className="mr-1 h-4 w-4" /> Ver Inscriptos
            </Button>
            */}
          </div>
        </CardContent>
        <CardFooter>
          <Button
            onClick={handleBooking}
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
            disabled={classInfo.availableSlots <= 0} // Simplified disabled logic
          >
            {canBook && <UserCheck className="mr-2 h-4 w-4" /> }
            {buttonText}
          </Button>
        </CardFooter>
      </Card>

      {/* Success Dialog */}
      <AlertDialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center text-green-600">
              <UserCheck className="mr-2 h-6 w-6" />
              ¡Reserva Confirmada!
            </AlertDialogTitle>
            <AlertDialogDescription className="py-2 text-base">
              {successDialogMessage}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setShowSuccessDialog(false)} className="bg-green-600 hover:bg-green-700">
              Entendido
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Placeholder for Attendees Dialog - to be implemented
      <AlertDialog open={showAttendeesDialog} onOpenChange={setShowAttendeesDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Inscriptos en {classInfo.name}</AlertDialogTitle>
            <AlertDialogDescription>
              Aquí se mostrará la lista de miembros inscriptos. (Funcionalidad pendiente)
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cerrar</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      */}
    </>
  );
}
