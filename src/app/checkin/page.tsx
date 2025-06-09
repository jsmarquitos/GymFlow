
'use client';

import { CheckinClient } from '@/components/checkin/CheckinClient';
import { useGymSettings } from '@/hooks/useGymSettings';
import { Loader2, ShieldCheckIcon } from 'lucide-react';

export default function CheckinPage() {
  const { settings, isLoading: isLoadingSettings } = useGymSettings();

  const gymName = isLoadingSettings || !settings?.gymName ? "Gimnasio" : settings.gymName;

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-0px)] p-2 sm:p-4 bg-gradient-to-br from-background to-muted/30">
      <header className="mb-8 text-center">
        <ShieldCheckIcon className="mx-auto h-12 w-12 text-primary mb-3" />
        {isLoadingSettings ? (
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary mb-1" />
        ) : (
          <h1 className="text-3xl font-extrabold text-foreground mb-1 tracking-tight">
            {gymName}
          </h1>
        )}
        <h2 className="text-2xl font-bold text-primary">Sistema de Check-in</h2>
        {/* <p className="text-base text-muted-foreground mt-2">Ingresa tu DNI para registrar tu asistencia y ver tu estado.</p> */}
      </header>
      <CheckinClient />
    </div>
  );
}
