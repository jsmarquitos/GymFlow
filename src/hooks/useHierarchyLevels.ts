
"use client";

import { useContext } from 'react';
import { HierarchyLevelContext } from '@/contexts/HierarchyLevelContext';

export const useHierarchyLevels = () => {
  const context = useContext(HierarchyLevelContext);
  if (context === undefined) {
    throw new Error('useHierarchyLevels debe ser utilizado dentro de un HierarchyLevelProvider');
  }
  return context;
};
