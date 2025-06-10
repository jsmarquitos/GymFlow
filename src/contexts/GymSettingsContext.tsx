
'use client';

import type { GymSettings } from '@/types';
import { MOCK_GYM_SETTINGS } from '@/lib/constants';
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebaseConfig'; // Importar la configuración de Firebase
import { doc, getDoc, setDoc } from 'firebase/firestore'; // Funciones de Firestore

interface GymSettingsContextType {
  settings: GymSettings | null;
  updateSettings: (newSettings: GymSettings) => Promise<void>; // Ahora es asíncrona
  isLoading: boolean;
}

export const GymSettingsContext = createContext<GymSettingsContextType | undefined>(undefined);

const FIRESTORE_COLLECTION = 'gym_config'; // Nombre de la colección en Firestore
const FIRESTORE_DOC_ID = 'main_settings'; // ID del documento para la configuración principal

export function GymSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<GymSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchSettings = async () => {
      setIsLoading(true);
      if (!db) {
        console.error("Firestore no está inicializado. Verifica firebaseConfig.ts y las variables de entorno.");
        setSettings(MOCK_GYM_SETTINGS); // Fallback a mock si db no está disponible
        setIsLoading(false);
        return;
      }
      try {
        const settingsDocRef = doc(db, FIRESTORE_COLLECTION, FIRESTORE_DOC_ID);
        const docSnap = await getDoc(settingsDocRef);

        if (docSnap.exists()) {
          setSettings(docSnap.data() as GymSettings);
        } else {
          // El documento no existe, inicializar con MOCK_GYM_SETTINGS en Firestore
          console.log('No se encontró configuración en Firestore, inicializando con MOCK_GYM_SETTINGS.');
          await setDoc(settingsDocRef, MOCK_GYM_SETTINGS);
          setSettings(MOCK_GYM_SETTINGS);
        }
      } catch (error) {
        console.error("Error al obtener la configuración del gimnasio de Firestore:", error);
        // Fallback a mock settings si Firestore no está disponible, pero no los escribe
        setSettings(MOCK_GYM_SETTINGS);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSettings();
  }, []);

  const updateSettings = useCallback(async (newSettings: GymSettings) => {
    if (!db) {
      console.error("Firestore no está inicializado. No se pueden guardar los cambios.");
      // Podrías mostrar un toast de error aquí
      return;
    }
    setIsLoading(true); // Indicar estado de carga durante la actualización
    try {
      const settingsDocRef = doc(db, FIRESTORE_COLLECTION, FIRESTORE_DOC_ID);
      // Usar merge: true para actualizar solo los campos presentes en newSettings
      // y no sobrescribir campos que podrían haberse añadido directamente en Firestore.
      await setDoc(settingsDocRef, newSettings, { merge: true }); 
      setSettings(newSettings);
      console.log("Configuración del gimnasio actualizada en Firestore.");
    } catch (error) {
      console.error("Error al actualizar la configuración del gimnasio en Firestore:", error);
      // Opcionalmente, revertir a la configuración anterior o mostrar un error al usuario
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
