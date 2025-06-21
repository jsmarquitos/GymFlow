"use client";

import Image from "next/image";
import type { ClassSchedule } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Users, Clock, CalendarDays, Info, UserCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { getIconComponent } from "@/lib/icons";
import React, { useState } from "react";
import { BookingDateSelectionDialog } from "./BookingDateSelectionDialog";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ClassCardProps {
  classInfo: ClassSchedule;
}

export function ClassCard({ classInfo }: ClassCardProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const IconComponent = getIconComponent(classInfo.iconName);
  const [isBookingDialogOpen, setIsBookingDialogOpen] = useState(false);

  const handleBookButtonClick = () => {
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
    
    setIsBookingDialogOpen(true);
  };
  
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
            <span>Capacidad para {classInfo.totalSlots} personas</span>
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
          </div>
        </CardContent>
        <CardFooter>
          <Button
            onClick={handleBookButtonClick}
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            <UserCheck className="mr-2 h-4 w-4" />
            Reservar
          </Button>
        </CardFooter>
      </Card>
      
      <BookingDateSelectionDialog 
        isOpen={isBookingDialogOpen}
        onOpenChange={setIsBookingDialogOpen}
        classInfo={classInfo}
      />
    </>
  );
}
