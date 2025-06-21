
"use client";

import { useMemo } from 'react';
import type { ClassBooking } from '@/types';
import { useClassSchedules } from '@/hooks/useClassSchedules';
import type { Timestamp } from 'firebase/firestore';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose } from '@/components/ui/dialog';
import { Loader2, User, Calendar, Group } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent } from '@/components/ui/card';
import { format, parse } from 'date-fns';
import { es } from 'date-fns/locale';

interface ClassBookingsDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  classId: string | null;
  className: string | null;
}

export function ClassBookingsDialog({ isOpen, onOpenChange, classId, className }: ClassBookingsDialogProps) {
  const { bookings: allBookings, isLoading } = useClassSchedules();

  const classSpecificBookings = useMemo(() => {
    if (!classId) return [];
    // Sort bookings by date and then by booking time for consistent display
    return allBookings
      .filter(b => b.classId === classId)
      .sort((a, b) => {
        const dateComparison = b.classDate.localeCompare(a.classDate);
        if (dateComparison !== 0) return dateComparison;
        const timeA = (a.bookingTime as Timestamp)?.toDate().getTime() || 0;
        const timeB = (b.bookingTime as Timestamp)?.toDate().getTime() || 0;
        return timeB - timeA;
      });
  }, [classId, allBookings]);

  const groupedBookings = useMemo(() => {
    return classSpecificBookings.reduce((acc, booking) => {
      const dateKey = booking.classDate; // YYYY-MM-DD
      if (!acc[dateKey]) {
        acc[dateKey] = [];
      }
      acc[dateKey].push(booking);
      return acc;
    }, {} as Record<string, ClassBooking[]>);
  }, [classSpecificBookings]);

  const sortedDateKeys = Object.keys(groupedBookings); // Already sorted from classSpecificBookings memo

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Inscripciones para: {className}</DialogTitle>
          <DialogDescription>
            Lista de miembros inscritos, agrupados por fecha de la clase.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="h-[60vh] pr-4">
          <div className="space-y-4 py-4">
            {isLoading ? (
              <div className="flex justify-center items-center h-40">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="ml-2">Cargando inscripciones...</p>
              </div>
            ) : sortedDateKeys.length > 0 ? (
              sortedDateKeys.map(dateKey => (
                <div key={dateKey}>
                  <h3 className="text-lg font-semibold my-2 flex items-center">
                    <Calendar className="mr-2 h-5 w-5 text-primary" />
                    Clase del: {format(parse(dateKey, 'yyyy-MM-dd', new Date()), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: es })}
                  </h3>
                  <Card>
                    <CardContent className="p-3">
                       <p className="text-sm text-muted-foreground mb-2">Total inscritos: {groupedBookings[dateKey].length}</p>
                      <ul className="space-y-2">
                        {groupedBookings[dateKey].map(booking => (
                          <li key={booking.id} className="flex items-center text-sm p-2 bg-muted/50 rounded-md">
                            <User className="mr-2 h-4 w-4 text-muted-foreground" />
                            <span className="font-medium">{booking.memberName || 'Nombre Desconocido'}</span>
                            <span className="text-xs text-muted-foreground ml-auto">
                              Reservado a las {(booking.bookingTime as Timestamp)?.toDate().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) || 'N/A'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                </div>
              ))
            ) : (
              <div className="text-center py-10">
                <Group className="mx-auto h-12 w-12 text-muted-foreground" />
                <p className="mt-4 text-muted-foreground">No hay inscripciones para esta clase.</p>
              </div>
            )}
          </div>
        </ScrollArea>
        <DialogClose asChild>
           <Button type="button" variant="outline" className="mt-4">Cerrar</Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
