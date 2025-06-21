
"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import type { ClassSchedule } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useClassSchedules } from '@/hooks/useClassSchedules';
import { useAuth } from '@/hooks/useAuth';
import { format, addDays, getDay } from 'date-fns';
import { es } from 'date-fns/locale';
import { Loader2, CalendarPlus, UserCheck, Users, XCircle, CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface BookingDateSelectionDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  classInfo: ClassSchedule;
}

const dayMap: { [key: string]: number } = {
  dom: 0, lun: 1, mar: 2, mié: 3, jue: 4, vie: 5, sáb: 6
};

const getUpcomingClassDates = (timeString: string, count: number): Date[] => {
  const dayShortNames = Object.keys(dayMap).filter(key => 
    timeString.toLowerCase().split(/[,-]/).some(part => part.trim().startsWith(key))
  );
  const classDays = dayShortNames.map(shortName => dayMap[shortName]);
  
  const upcomingDates: Date[] = [];
  let currentDate = new Date();
  
  while (upcomingDates.length < count) {
    if (classDays.includes(getDay(currentDate))) {
      upcomingDates.push(new Date(currentDate));
    }
    currentDate.setDate(currentDate.getDate() + 1);
  }
  return upcomingDates;
};


export function BookingDateSelectionDialog({ isOpen, onOpenChange, classInfo }: BookingDateSelectionDialogProps) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [isBooking, setIsBooking] = useState(false);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const { user } = useAuth();
  const { getBookingCountForClassDate, bookClassForDate, isMemberBookedForClassDate, isLoading: isLoadingBookings } = useClassSchedules();

  const upcomingDates = useMemo(() => getUpcomingClassDates(classInfo.time, 5), [classInfo.time]);
  
  useEffect(() => {
    if (!isOpen) {
      setSelectedDate(null);
      setIsBooking(false);
    }
  }, [isOpen]);

  const handleConfirmBooking = async () => {
    if (!selectedDate) {
      toast({ title: "Selección requerida", description: "Por favor, elige una fecha para reservar.", variant: "destructive" });
      return;
    }
    setIsBooking(true);
    const success = await bookClassForDate(classInfo, selectedDate);
    if (success) {
      setShowSuccessDialog(true);
      onOpenChange(false); // Close selection dialog
    }
    setIsBooking(false);
  };
  
  const getSuccessMessage = () => {
    if (!user?.name || !selectedDate) return "¡Reserva confirmada!";
    const formattedDate = format(new Date(selectedDate.replace(/-/g, '/')), "EEEE, dd 'de' MMMM", { locale: es });
    return `${user.name}, has reservado tu lugar en ${classInfo.name} para el ${formattedDate}.`;
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Seleccionar Fecha para {classInfo.name}</DialogTitle>
            <DialogDescription>
              Elige una de las próximas fechas disponibles para esta clase.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            {isLoadingBookings ? (
              <div className="flex items-center justify-center p-4">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <p className="ml-2 text-muted-foreground">Cargando disponibilidad...</p>
              </div>
            ) : upcomingDates.map(date => {
              const dateString = format(date, 'yyyy-MM-dd');
              const bookingCount = getBookingCountForClassDate(classInfo.id, dateString);
              const availableSlots = classInfo.totalSlots - bookingCount;
              const isAlreadyBooked = user?.memberId ? isMemberBookedForClassDate(classInfo.id, dateString, user.memberId) : false;
              const isFull = availableSlots <= 0;

              return (
                <button
                  key={dateString}
                  onClick={() => setSelectedDate(dateString)}
                  disabled={isFull && !isAlreadyBooked}
                  className={cn(
                    "w-full text-left p-3 border rounded-lg flex justify-between items-center transition-all duration-200",
                    selectedDate === dateString ? "ring-2 ring-primary border-primary" : "hover:border-primary/50",
                    isFull && !isAlreadyBooked ? "bg-muted/50 cursor-not-allowed opacity-60" : "cursor-pointer"
                  )}
                >
                  <div>
                    <p className="font-semibold capitalize">{format(date, "EEEE, dd 'de' MMMM", { locale: es })}</p>
                    <p className={cn(
                        "text-sm",
                        isFull && !isAlreadyBooked ? "text-destructive" : "text-muted-foreground"
                    )}>
                      {isAlreadyBooked 
                        ? <span className="flex items-center text-green-600"><UserCheck className="h-4 w-4 mr-1"/> Ya estás inscripto</span>
                        : isFull 
                        ? <span className="flex items-center text-destructive"><XCircle className="h-4 w-4 mr-1"/> Clase llena</span>
                        : <span className="flex items-center"><Users className="h-4 w-4 mr-1"/> {availableSlots} de {classInfo.totalSlots} cupos disponibles</span>
                      }
                    </p>
                  </div>
                   {selectedDate === dateString && <CheckCircle className="h-6 w-6 text-primary" />}
                </button>
              );
            })}
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline">Cancelar</Button></DialogClose>
            <Button onClick={handleConfirmBooking} disabled={!selectedDate || isBooking || isLoadingBookings}>
              {isBooking ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CalendarPlus className="mr-2 h-4 w-4" />}
              Confirmar Reserva
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center text-green-600">
              <UserCheck className="mr-2 h-6 w-6" />
              ¡Reserva Confirmada!
            </AlertDialogTitle>
            <AlertDialogDescription className="py-2 text-base">
              {getSuccessMessage()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setShowSuccessDialog(false)} className="bg-green-600 hover:bg-green-700">
              Entendido
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
