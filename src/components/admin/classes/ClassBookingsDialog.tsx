
"use client";

import { useState, useEffect } from 'react';
import type { ClassBooking } from '@/types';
import { db } from '@/lib/firebaseConfig';
import { collection, query, where, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose } from '@/components/ui/dialog';
import { Loader2, User, Calendar, Group } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent } from '@/components/ui/card';

// Extended type for client-side use
interface ClassBookingWithDate extends Omit<ClassBooking, 'bookingTime'> {
  id: string;
  bookingTime: Date;
}

interface ClassBookingsDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  classId: string | null;
  className: string | null;
}

export function ClassBookingsDialog({ isOpen, onOpenChange, classId, className }: ClassBookingsDialogProps) {
  const [bookings, setBookings] = useState<ClassBookingWithDate[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen && classId) {
      const fetchBookings = async () => {
        setIsLoading(true);
        if (!db) {
          console.error("Firestore not initialized");
          setIsLoading(false);
          return;
        }
        try {
          const bookingsQuery = query(
            collection(db, 'classBookings'),
            where('classId', '==', classId),
            orderBy('bookingTime', 'desc')
          );
          const querySnapshot = await getDocs(bookingsQuery);
          const fetchedBookings = querySnapshot.docs.map(doc => {
            const data = doc.data() as ClassBooking;
            const bookingTime = (data.bookingTime as Timestamp).toDate();
            return { ...data, id: doc.id, bookingTime };
          });
          setBookings(fetchedBookings);
        } catch (error) {
          console.error("Error fetching class bookings:", error);
        }
        setIsLoading(false);
      };
      fetchBookings();
    } else {
      setBookings([]); // Clear bookings when dialog is closed or no classId
    }
  }, [isOpen, classId]);

  const groupedBookings = bookings.reduce((acc, booking) => {
    const dateKey = booking.bookingTime.toISOString().split('T')[0]; // YYYY-MM-DD
    if (!acc[dateKey]) {
      acc[dateKey] = [];
    }
    acc[dateKey].push(booking);
    return acc;
  }, {} as Record<string, ClassBookingWithDate[]>);

  const sortedDateKeys = Object.keys(groupedBookings).sort((a, b) => b.localeCompare(a));

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Inscripciones para: {className}</DialogTitle>
          <DialogDescription>
            Lista de miembros inscritos en esta clase, agrupados por la fecha en que se realizó la reserva.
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
                    Reservas del {new Date(dateKey + 'T00:00:00').toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                  </h3>
                  <Card>
                    <CardContent className="p-3">
                      <ul className="space-y-2">
                        {groupedBookings[dateKey].map(booking => (
                          <li key={booking.id} className="flex items-center text-sm p-2 bg-muted/50 rounded-md">
                            <User className="mr-2 h-4 w-4 text-muted-foreground" />
                            <span className="font-medium">{booking.memberName || 'Nombre Desconocido'}</span>
                            <span className="text-xs text-muted-foreground ml-auto">
                              Reservado a las {booking.bookingTime.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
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
