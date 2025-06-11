
'use client';

import type { GymSettings } from '@/types';
import { MOCK_GYM_SETTINGS } from '@/lib/constants';
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig'; 
import { doc, getDoc, setDoc } from 'firebase/firestore'; 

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

  useEffect(() => {
    const fetchSettings = async () => {
      setIsLoading(true);
      if (!db) {
        console.error("Firestore no está inicializado. Verifica firebaseConfig.ts y las variables de entorno.");
        setSettings(null); // Establecer a null si no hay DB
        setIsLoading(false);
        return;
      }
      try {
        const settingsDocRef = doc(db, FIRESTORE_COLLECTION, FIRESTORE_DOC_ID);
        const docSnap = await getDoc(settingsDocRef);

        if (docSnap.exists()) {
          setSettings(docSnap.data() as GymSettings);
        } else {
          console.log('No se encontró configuración en Firestore, inicializando con MOCK_GYM_SETTINGS.');
          await setDoc(settingsDocRef, MOCK_GYM_SETTINGS);
          setSettings(MOCK_GYM_SETTINGS); // Establecer con mocks después de sembrar
        }
      } catch (error) {
        console.error("Error al obtener la configuración del gimnasio de Firestore:", error);
        setSettings(null); // Establecer a null en caso de error
      } finally {
        setIsLoading(false);
      }
    };

    fetchSettings();
  }, []);

  const updateSettings = useCallback(async (newSettings: GymSettings) => {
    if (!db) {
      console.error("Firestore no está inicializado. No se pueden guardar los cambios.");
      return;
    }
    setIsLoading(true); 
    try {
      const settingsDocRef = doc(db, FIRESTORE_COLLECTION, FIRESTORE_DOC_ID);
      await setDoc(settingsDocRef, newSettings, { merge: true }); 
      setSettings(newSettings);
      console.log("Configuración del gimnasio actualizada en Firestore.");
    } catch (error) {
      console.error("Error al actualizar la configuración del gimnasio en Firestore:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return (
    <GymSettingsContext.Provider value={{ settings, updateSettings, isLoading }}>
      {children}
    </GymSettingsContext.Provider>
  );
}
