
'use client';

import { useState, useEffect, useCallback } from 'react';
import { CheckinClient } from '@/components/checkin/CheckinClient';
import { useGymSettings } from '@/hooks/useGymSettings';
import { Loader2, ShieldCheckIcon, Expand, Minimize } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MemberDisplayInfo } from '@/types';
import { Button } from '@/components/ui/button';

export default function CheckinPage() {
  const { settings, isLoading: isLoadingSettings } = useGymSettings();
  const [isVipFlowActive, setIsVipFlowActive] = useState(false);
  const [overallCheckinStatus, setOverallCheckinStatus] = useState<MemberDisplayInfo['messageType'] | 'info' | 'idle'>('idle');
  const [isFullScreen, setIsFullScreen] = useState(false);

  const attemptFullscreen = useCallback(async () => {
    try {
      if (typeof document !== 'undefined' && document.documentElement) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        } else if ((document.documentElement as any).mozRequestFullScreen) { /* Firefox */
          await (document.documentElement as any).mozRequestFullScreen();
        } else if ((document.documentElement as any).webkitRequestFullscreen) { /* Chrome, Safari & Opera */
          await (document.documentElement as any).webkitRequestFullscreen();
        } else if ((document.documentElement as any).msRequestFullscreen) { /* IE/Edge */
          await (document.documentElement as any).msRequestFullscreen();
        }
      }
    } catch (err) {
      console.warn("Fullscreen request was denied or failed:", err);
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      attemptFullscreen(); 

      const handleFullscreenChange = () => {
        setIsFullScreen(!!document.fullscreenElement);
      };

      document.addEventListener('fullscreenchange', handleFullscreenChange);
      return () => {
        document.removeEventListener('fullscreenchange', handleFullscreenChange);
      };
    }
  }, [attemptFullscreen]);

  const toggleFullscreen = async () => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      await attemptFullscreen();
    } else {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    }
  };

  const gymName = isLoadingSettings || !settings?.gymName ? "Gimnasio" : settings.gymName;

  const handleVipCheckinStatus = (isVipActive: boolean) => {
    setIsVipFlowActive(isVipActive);
    if (isVipActive) {
      setOverallCheckinStatus('success');
    }
  };

  const handleOverallCheckinStatus = (status: MemberDisplayInfo['messageType'] | 'info' | 'idle') => {
    setOverallCheckinStatus(status);
  };

  let backgroundClass = "bg-gradient-to-br from-background to-muted/30";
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
      case 'info':
        backgroundClass = "bg-gradient-to-br from-blue-300 via-blue-400 to-blue-500";
        break;
      case 'idle':
      default:
        break;
    }
  }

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
      "flex flex-col items-center justify-center min-h-[calc(100vh-0px)] p-2 sm:p-4 transition-colors duration-500 relative",
      backgroundClass
    )}>
      <Button
        variant="ghost"
        size="icon"
        onClick={toggleFullscreen}
        className={cn(
          "absolute top-4 right-4 z-50", 
          mutedTextColor, 
          "opacity-30 hover:opacity-60 focus:opacity-100 hover:bg-transparent"
        )}
        title={isFullScreen ? "Salir de pantalla completa" : "Entrar en pantalla completa"}
      >
        {isFullScreen ? <Minimize className="h-6 w-6" /> : <Expand className="h-6 w-6" />}
      </Button>

      <header className="mb-12 text-center">
        <ShieldCheckIcon className={cn("mx-auto h-20 w-20 mb-6", secondaryTextColor)} />
        {isLoadingSettings ? (
          <Loader2 className={cn("mx-auto h-10 w-10 animate-spin mb-2", secondaryTextColor)} />
        ) : (
          <h1 className={cn(
            "text-5xl font-extrabold mb-2 tracking-tight",
            primaryTextColor
          )}>
            {gymName}
          </h1>
        )}
        <h2 className={cn(
          "text-4xl font-bold",
          secondaryTextColor
        )}>
          Ingresá tu DNI
        </h2>
        <p className={cn(
          "text-lg mt-3",
          mutedTextColor
        )}>
          Registra tu asistencia y verifica tu estado.
        </p>
      </header>
      <div className="w-full max-w-xl">
        <CheckinClient
          onVipCheckinStatusChange={handleVipCheckinStatus}
          onCheckinStatusChange={handleOverallCheckinStatus}
        />
      </div>
      <footer className={cn("mt-12 text-center text-xs", mutedTextColor)}>
        <p>desarrollado por mpdevs.uno</p>
      </footer>
    </div>
  );
}
