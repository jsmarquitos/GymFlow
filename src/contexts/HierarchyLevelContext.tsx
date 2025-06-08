
"use client";

import type { HierarchyLevel } from "@/types";
import { MOCK_HIERARCHY_LEVELS } from "@/lib/constants";
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';

interface HierarchyLevelContextType {
  hierarchyLevels: HierarchyLevel[];
  addHierarchyLevel: (newLevel: Omit<HierarchyLevel, 'id'>) => void;
  updateHierarchyLevel: (updatedLevel: HierarchyLevel) => void;
  deleteHierarchyLevel: (levelId: string) => void;
  isLoading: boolean;
  getHierarchyLevelById: (levelId: string) => HierarchyLevel | undefined;
}

export const HierarchyLevelContext = createContext<HierarchyLevelContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'gymHierarchyLevels';

export function HierarchyLevelProvider({ children }: { children: ReactNode }) {
  const [hierarchyLevels, setHierarchyLevels] = useState<HierarchyLevel[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    try {
      const storedLevels = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (storedLevels) {
        setHierarchyLevels(JSON.parse(storedLevels));
      } else {
        const initialLevels = MOCK_HIERARCHY_LEVELS.map(level => ({ ...level, id: level.id || uuidv4() }));
        setHierarchyLevels(initialLevels);
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(initialLevels));
      }
    } catch (error) {
      console.error("Error al leer los niveles de jerarquía de localStorage", error);
      const fallbackLevels = MOCK_HIERARCHY_LEVELS.map(level => ({ ...level, id: level.id || uuidv4() }));
      setHierarchyLevels(fallbackLevels);
    }
    setIsLoading(false);
  }, []);

  const persistHierarchyLevels = (updatedLevels: HierarchyLevel[]) => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updatedLevels));
    } catch (error) {
      console.error("Error al guardar los niveles de jerarquía en localStorage", error);
    }
  };

  const addHierarchyLevel = useCallback((newLevelData: Omit<HierarchyLevel, 'id'>) => {
    const fullNewLevel = { ...newLevelData, id: uuidv4() };
    setHierarchyLevels(prevLevels => {
      const updatedLevels = [...prevLevels, fullNewLevel];
      persistHierarchyLevels(updatedLevels);
      return updatedLevels;
    });
  }, []);

  const updateHierarchyLevel = useCallback((updatedLevelData: HierarchyLevel) => {
    setHierarchyLevels(prevLevels => {
      const updatedLevels = prevLevels.map(level => level.id === updatedLevelData.id ? updatedLevelData : level);
      persistHierarchyLevels(updatedLevels);
      return updatedLevels;
    });
  }, []);

  const deleteHierarchyLevel = useCallback((levelId: string) => {
    setHierarchyLevels(prevLevels => {
      const updatedLevels = prevLevels.filter(level => level.id !== levelId);
      persistHierarchyLevels(updatedLevels);
      return updatedLevels;
    });
  }, []);

  const getHierarchyLevelById = useCallback((levelId: string) => {
    return hierarchyLevels.find(level => level.id === levelId);
  }, [hierarchyLevels]);

  return (
    <HierarchyLevelContext.Provider value={{ hierarchyLevels, addHierarchyLevel, updateHierarchyLevel, deleteHierarchyLevel, isLoading, getHierarchyLevelById }}>
      {children}
    </HierarchyLevelContext.Provider>
  );
}
