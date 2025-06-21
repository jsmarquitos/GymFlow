
'use client';

import type { GymSettings } from '@/types';
import { MOCK_GYM_SETTINGS } from '@/lib/constants';
import { createContext, useState, useEffect, type ReactNode, useCallback, useRef } from 'react';
import { db } from '@/lib/firebaseConfig'; 
import { doc, setDoc, onSnapshot } from 'firebase/firestore'; 

interface GymSettingsContextType {
  settings: GymSettings | null;
  updateSettings: (newSettings: GymSettings) => Promise<void>; 
  isLoading: boolean;
}

export const GymSettingsContext = createContext<GymSettingsContextType | undefined>(undefined);

const FIRESTORE_COLLECTION = 'gym_config'; 
const FIRESTORE_DOC_ID = 'main_settings'; 

export function GymSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<GymSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const hasSeeded = useRef(false);

  useEffect(() => {
    let unsubscribe = () => {};

    const setupSettingsListener = () => {
      // setIsLoading(true); // isLoading is true by default
      if (!db) {
        console.error("Firestore no está inicializado. Verifica firebaseConfig.ts.");
        setSettings(MOCK_GYM_SETTINGS); // Fallback to mock
        setIsLoading(false);
        return;
      }

      const settingsDocRef = doc(db, FIRESTORE_COLLECTION, FIRESTORE_DOC_ID);

      unsubscribe = onSnapshot(settingsDocRef, async (docSnap) => { 
        if (docSnap.exists()) {
          setSettings(docSnap.data() as GymSettings);
        } else {
          if (!hasSeeded.current) {
            hasSeeded.current = true;
            console.log('No se encontró configuración en Firestore, inicializando con MOCK_GYM_SETTINGS.');
            try {
              await setDoc(settingsDocRef, MOCK_GYM_SETTINGS);
              // Listener will pick this up
            } catch (seedError) {
              console.error("Error al sembrar configuración inicial:", seedError);
              setSettings(MOCK_GYM_SETTINGS); // Fallback to mock on seed error
            }
          }
        }
        setIsLoading(false); // Set loading false after first snapshot or seeding attempt
      }, (error) => {
        console.error("Error al obtener/suscribir la configuración del gimnasio de Firestore:", error);
        setSettings(MOCK_GYM_SETTINGS); // Fallback to mock on error
        setIsLoading(false);
      });
    };

    setupSettingsListener();

    return () => unsubscribe();
  }, []); // Run once on mount

  const updateSettings = useCallback(async (newSettings: GymSettings) => {
    if (!db) {
      console.error("Firestore no inicializado. No se pueden guardar los cambios.");
      return;
    }
    // isLoading state will be handled by the onSnapshot listener if it causes a state update.
    // If you want immediate feedback, you could set isLoading true here and false in a .then/.catch
    try {
      const settingsDocRef = doc(db, FIRESTORE_COLLECTION, FIRESTORE_DOC_ID);
      await setDoc(settingsDocRef, newSettings, { merge: true }); 
      // setSettings(newSettings); // Listener will update the state
      console.log("Configuración del gimnasio actualizada en Firestore.");
    } catch (error) {
      console.error("Error al actualizar la configuración del gimnasio en Firestore:", error);
    }
  }, []);

  return (
    <GymSettingsContext.Provider value={{ settings, updateSettings, isLoading }}>
      {children}
    </GymSettingsContext.Provider>
  );
}
