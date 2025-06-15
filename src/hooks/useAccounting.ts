
"use client";

import { useContext } from 'react';
import { AccountingContext } from '@/contexts/AccountingContext';

export const useAccounting = () => {
  const context = useContext(AccountingContext);
  if (context === undefined) {
    throw new Error('useAccounting debe ser utilizado dentro de un AccountingProvider');
  }
  return context;
};
