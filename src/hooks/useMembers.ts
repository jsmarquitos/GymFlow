
"use client";

import { useContext } from 'react';
import { MemberContext } from '@/contexts/MemberContext';

export const useMembers = () => {
  const context = useContext(MemberContext);
  if (context === undefined) {
    throw new Error('useMembers debe ser utilizado dentro de un MemberProvider');
  }
  return context;
};
