
'use client';

import { CheckinClient } from '@/components/checkin/CheckinClient';
import { useGymSettings } from '@/hooks/useGymSettings';
import { Loader2, ShieldCheckIcon } from 'lucide-react';

export default function CheckinPage() {
  const { settings, isLoading: isLoadingSettings } = useGymSettings();

  const gymName = isLoadingSettings || !settings?.gymName ? "Gimnasio" : settings.gymName;

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-0px)] p-4 bg-gradient-to-br from-background to-muted/30">
      <header className="mb-12 text-center">
        <ShieldCheckIcon className="mx-auto h-20 w-20 text-primary mb-6" />
        {isLoadingSettings ? (
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary mb-3" />
        ) : (
          <h1 className="text-6xl font-extrabold text-foreground mb-3 tracking-tight">
            {gymName}
          </h1>
        )}
        <h2 className="text-5xl font-bold text-primary">Sistema de Check-in</h2>
        <p className="text-xl text-muted-foreground mt-3">Ingresa tu DNI para registrar tu asistencia y ver tu estado.</p>
      </header>
      <CheckinClient />
    </div>
  );
}
