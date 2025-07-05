'use client';

import { useEffect, useRef } from 'react';
import { useNotification } from '@/hooks/useNotification';
import type { AdminNotificationStatus } from '@/types';

// URLs for sound effects from a reliable CDN
const sounds: Record<AdminNotificationStatus, string> = {
  success: 'https://cdn.freesound.org/previews/270/270319_5123851-lq.mp3', // Positive ding
  warning: 'https://cdn.freesound.org/previews/336/336922_5123851-lq.mp3', // Neutral chime
  error: 'https://cdn.freesound.org/previews/404/404640_2103739-lq.mp3',   // Negative buzzer
  info: 'https://cdn.freesound.org/previews/573/573381_7263592-lq.mp3',    // Simple notification sound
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
