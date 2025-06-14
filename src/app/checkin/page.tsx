
'use client';

import { useState, useEffect } from 'react'; 
import { CheckinClient } from '@/components/checkin/CheckinClient';
import { useGymSettings } from '@/hooks/useGymSettings';
import { Loader2, ShieldCheckIcon } from 'lucide-react';
import { cn } from '@/lib/utils'; 
import type { MemberDisplayInfo } from '@/types';

export default function CheckinPage() {
  const { settings, isLoading: isLoadingSettings } = useGymSettings();
  const [isVipFlowActive, setIsVipFlowActive] = useState(false);
  const [overallCheckinStatus, setOverallCheckinStatus] = useState<MemberDisplayInfo['messageType'] | 'info' | 'idle'>('idle');

  const gymName = isLoadingSettings || !settings?.gymName ? "Gimnasio" : settings.gymName;

  const handleVipCheckinStatus = (isVipActive: boolean) => {
    setIsVipFlowActive(isVipActive);
    if (isVipActive) {
      // If VIP becomes active, it implies a success state for overall status if not already set
      // This ensures the VIP background takes precedence if VIP is true.
      setOverallCheckinStatus('success'); 
    }
  };

  const handleOverallCheckinStatus = (status: MemberDisplayInfo['messageType'] | 'info' | 'idle') => {
    setOverallCheckinStatus(status);
    // If a non-VIP status makes VIP flow inactive
    if (status !== 'success' || !isVipFlowActive) { // More precise condition to turn off VIP if status isn't a VIP-like success
        // setIsVipFlowActive(false); // Let onVipCheckinStatusChange handle this primarily
    }
  };

  // Dynamically determine background class
  let backgroundClass = "bg-gradient-to-br from-background to-muted/30"; // Default
  if (isVipFlowActive) {
    backgroundClass = "bg-gradient-to-br from-yellow-300 via-amber-400 to-yellow-500";
  } else {
    switch (overallCheckinStatus) {
      case 'success':
        backgroundClass = "bg-gradient-to-br from-green-400 via-green-500 to-green-600";
        break;
      case 'warning':
        backgroundClass = "bg-gradient-to-br from-orange-400 via-amber-500 to-orange-600";
        break;
      case 'error':
        backgroundClass = "bg-gradient-to-br from-red-400 via-red-500 to-red-600";
        break;
      case 'info': // Could be a neutral or slightly different background
        backgroundClass = "bg-gradient-to-br from-blue-300 via-blue-400 to-blue-500";
        break;
      case 'idle':
      default:
        // Default background is already set
        break;
    }
  }
  
  // Determine text color based on background for better contrast
  let primaryTextColor = "text-foreground";
  let secondaryTextColor = "text-primary";
  let mutedTextColor = "text-muted-foreground";

  if (isVipFlowActive) {
    primaryTextColor = "text-yellow-900";
    secondaryTextColor = "text-yellow-800";
    mutedTextColor = "text-yellow-700";
  } else if (overallCheckinStatus === 'success') {
    primaryTextColor = "text-green-50";
    secondaryTextColor = "text-green-100";
    mutedTextColor = "text-green-200";
  } else if (overallCheckinStatus === 'warning') {
    primaryTextColor = "text-orange-50";
    secondaryTextColor = "text-orange-100";
    mutedTextColor = "text-orange-200";
  } else if (overallCheckinStatus === 'error') {
    primaryTextColor = "text-red-50";
    secondaryTextColor = "text-red-100";
    mutedTextColor = "text-red-200";
  } else if (overallCheckinStatus === 'info') {
    primaryTextColor = "text-blue-50";
    secondaryTextColor = "text-blue-100";
    mutedTextColor = "text-blue-200";
  }


  return (
    <div className={cn(
      "flex flex-col items-center justify-center min-h-[calc(100vh-0px)] p-2 sm:p-4 transition-colors duration-500",
      backgroundClass
    )}>
      <header className="mb-8 text-center">
        <ShieldCheckIcon className={cn("mx-auto h-12 w-12 mb-3", secondaryTextColor)} />
        {isLoadingSettings ? (
          <Loader2 className={cn("mx-auto h-7 w-7 animate-spin mb-1", secondaryTextColor)} />
        ) : (
          <h1 className={cn(
            "text-3xl font-extrabold mb-1 tracking-tight",
            primaryTextColor
          )}>
            {gymName}
          </h1>
        )}
        <h2 className={cn(
          "text-2xl font-bold",
          secondaryTextColor
        )}>
          Ingresá tu DNI
        </h2>
        <p className={cn(
          "text-base mt-2",
          mutedTextColor
        )}>
          Registra tu asistencia y verifica tu estado.
        </p>
      </header>
      <CheckinClient 
        onVipCheckinStatusChange={handleVipCheckinStatus} 
        onCheckinStatusChange={handleOverallCheckinStatus} 
      />
    </div>
  );
}
