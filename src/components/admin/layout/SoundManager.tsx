'use client';

import { useEffect, useRef } from 'react';
import { useNotification } from '@/hooks/useNotification';
import type { AdminNotificationStatus } from '@/types';

// URLs for shorter sound effects from a reliable CDN
const sounds: Record<AdminNotificationStatus, string> = {
  success: 'https://cdn.freesound.org/previews/411/411742_681973-lq.mp3', // Short Ding
  warning: 'https://cdn.freesound.org/previews/450/450842_681973-lq.mp3', // Short Alert
  error: 'https://cdn.freesound.org/previews/173/173931_3203401-lq.mp3',   // Short Error
  info: 'https://cdn.freesound.org/previews/402/402377_5123851-lq.mp3',    // Short Pop
};

export function SoundManager() {
  const { soundToPlay, setSoundToPlay } = useNotification();
  const audioRefs = useRef<Record<string, HTMLAudioElement>>({});

  // Preload audio elements
  useEffect(() => {
    Object.entries(sounds).forEach(([key, src]) => {
      if (!audioRefs.current[key]) {
        const audio = new Audio(src);
        audio.preload = 'auto';
        audioRefs.current[key] = audio;
      }
    });
  }, []);

  useEffect(() => {
    if (soundToPlay) {
      const audio = audioRefs.current[soundToPlay];
      if (audio) {
        // Reset playback time and play the sound
        audio.currentTime = 0;
        audio.play().catch(error => {
          console.warn(`Audio playback failed for '${soundToPlay}':`, error);
        });
      }
      // Reset the sound trigger in the context after attempting to play
      setSoundToPlay(null);
    }
  }, [soundToPlay, setSoundToPlay]);

  return null; // This component does not render anything
}
