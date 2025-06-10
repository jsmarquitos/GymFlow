
"use client";

import { useContext } from 'react';
import { PaymentContext } from '@/contexts/PaymentContext';

export const usePayments = () => {
  const context = useContext(PaymentContext);
  if (context === undefined) {
    throw new Error('usePayments debe ser utilizado dentro de un PaymentProvider');
  }
  return context;
};
