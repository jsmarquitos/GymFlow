
"use client";

import { useContext } from 'react';
import { SubscriptionPlanContext } from '@/contexts/SubscriptionPlanContext';

export const useSubscriptionPlans = () => {
  const context = useContext(SubscriptionPlanContext);
  if (context === undefined) {
    throw new Error('useSubscriptionPlans debe ser utilizado dentro de un SubscriptionPlanProvider');
  }
  return context;
};
