
'use client';

import { useState } from 'react'; // Renamed useState to avoid conflict if any
import { CheckinClient } from '@/components/checkin/CheckinClient';
import { useGymSettings } from '@/hooks/useGymSettings';
import { Loader2, ShieldCheckIcon } from 'lucide-react';
import { cn } from '@/lib/utils'; // Import cn for conditional classes

export default function CheckinPage() {
  const { settings, isLoading: isLoadingSettings } = useGymSettings();
  const [isVipFlowActive, setIsVipFlowActive] = useState(false); // State for VIP background

  const gymName = isLoadingSettings || !settings?.gymName ? "Gimnasio" : settings.gymName;

  const handleVipCheckinStatus = (isVipActive: boolean) => {
    setIsVipFlowActive(isVipActive);
  };

  return (
    <div className={cn(
      "flex flex-col items-center justify-center min-h-[calc(100vh-0px)] p-2 sm:p-4 transition-colors duration-500",
      isVipFlowActive 
        ? "bg-gradient-to-br from-yellow-300 via-amber-400 to-yellow-500" 
        : "bg-gradient-to-br from-background to-muted/30"
    )}>
      <header className="mb-8 text-center">
        <ShieldCheckIcon className="mx-auto h-12 w-12 text-primary mb-3" />
        {isLoadingSettings ? (
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary mb-1" />
        ) : (
          <h1 className={cn(
            "text-3xl font-extrabold mb-1 tracking-tight",
            isVipFlowActive ? "text-yellow-900" : "text-foreground"
          )}>
            {gymName}
          </h1>
        )}
        <h2 className={cn(
          "text-2xl font-bold",
          isVipFlowActive ? "text-yellow-800" : "text-primary"
        )}>
          Ingresá tu DNI
        </h2>
        <p className={cn(
          "text-base mt-2",
          isVipFlowActive ? "text-yellow-700" : "text-muted-foreground"
        )}>
          Registra tu asistencia y verifica tu estado.
        </p>
      </header>
      <CheckinClient onVipCheckinStatusChange={handleVipCheckinStatus} />
    </div>
  );
}
