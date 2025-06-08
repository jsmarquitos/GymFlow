
import { CheckinClient } from '@/components/checkin/CheckinClient';
import { ShieldCheckIcon } from 'lucide-react';

export default function CheckinPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-160px)] p-4 bg-gradient-to-br from-background to-muted/30">
      <header className="mb-12 text-center">
        <ShieldCheckIcon className="mx-auto h-20 w-20 text-primary mb-4" />
        <h1 className="text-5xl font-bold text-primary">Sistema de Check-in</h1>
        <p className="text-xl text-muted-foreground mt-2">Ingresa tu DNI para registrar tu asistencia y ver tu estado.</p>
      </header>
      <CheckinClient />
    </div>
  );
}
