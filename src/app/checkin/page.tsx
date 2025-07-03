
'use client';

import { useState, useEffect, useCallback } from 'react';
import { CheckinClient } from '@/components/checkin/CheckinClient';
import { useGymSettings } from '@/hooks/useGymSettings';
import { Loader2, ShieldCheckIcon, Star } from 'lucide-react'; 
import { cn } from '@/lib/utils';
import type { MemberDisplayInfo } from '@/types';
import Confetti from 'react-confetti';

export default function CheckinPage() {
  const { settings, isLoading: isLoadingSettings } = useGymSettings();
  const [isVipFlowActive, setIsVipFlowActive] = useState(false);
  const [isBirthday, setIsBirthday] = useState(false);
  const [windowSize, setWindowSize] = useState({ width: 0, height: 0 });
  const [overallCheckinStatus, setOverallCheckinStatus] = useState<MemberDisplayInfo['messageType'] | 'info' | 'idle'>('idle');

  useEffect(() => {
    const handleResize = () => {
      setWindowSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    if (typeof window !== 'undefined') {
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }
  }, []);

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
    }
  }, [attemptFullscreen]);

  const gymName = isLoadingSettings || !settings?.gymName ? "Gimnasio" : settings.gymName;

  const handleVipCheckinStatus = (isVipActive: boolean) => {
    setIsVipFlowActive(isVipActive);
    if (isVipActive) {
      setOverallCheckinStatus('success');
    }
  };

  const handleBirthdayStatus = (isBirthdayActive: boolean) => {
    setIsBirthday(isBirthdayActive);
    if (isBirthdayActive) {
      setOverallCheckinStatus('success');
    }
  };

  const handleOverallCheckinStatus = (status: MemberDisplayInfo['messageType'] | 'info' | 'idle') => {
    setOverallCheckinStatus(status);
  };

  let backgroundClass = "bg-gradient-to-br from-background to-muted/30";
  if (isBirthday) {
    backgroundClass = "bg-gradient-to-br from-yellow-300 via-amber-400 to-orange-500";
  } else if (isVipFlowActive) {
    backgroundClass = "bg-gradient-to-br from-gray-700 via-gray-900 to-black";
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

  if (isBirthday) {
    primaryTextColor = "text-yellow-900";
    secondaryTextColor = "text-orange-800";
    mutedTextColor = "text-yellow-700";
  } else if (isVipFlowActive) {
    primaryTextColor = "text-yellow-300";
    secondaryTextColor = "text-yellow-200";
    mutedTextColor = "text-gray-400";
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
      {isBirthday && <Confetti width={windowSize.width} height={windowSize.height} recycle={false} numberOfPieces={400} />}

      <header className="mb-12 text-center">
        {isBirthday ? (
          <Star className={cn("mx-auto h-20 w-20 mb-6 text-yellow-300 fill-yellow-400", secondaryTextColor)} />
        ) : (
          <ShieldCheckIcon className={cn("mx-auto h-20 w-20 mb-6", secondaryTextColor)} />
        )}
        
        {isLoadingSettings ? (
          <Loader2 className={cn("mx-auto h-10 w-10 animate-spin mb-2", secondaryTextColor)} />
        ) : (
          <h1 className={cn(
            "text-4xl sm:text-5xl font-extrabold mb-2 tracking-tight",
            primaryTextColor
          )}>
            {gymName}
          </h1>
        )}
        <h2 className={cn(
          "text-3xl sm:text-4xl font-bold",
          secondaryTextColor
        )}>
          {isBirthday ? "¡Feliz Cumpleaños!" : "Ingresá tu DNI"}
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
          onBirthdayStatusChange={handleBirthdayStatus}
        />
      </div>
      <footer className={cn("mt-12 text-center text-xs", mutedTextColor)}>
        <a href="https://mpdevs.uno" target="_blank" rel="noopener noreferrer" className="hover:underline">
          desarrollado por mpdevs.uno
        </a>
      </footer>
    </div>
  );
}
