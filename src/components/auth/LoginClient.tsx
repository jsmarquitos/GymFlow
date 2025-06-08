
'use client';

import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { ShieldCheck } from 'lucide-react'; // UserIcon, BrainCircuit removed
import { useRouter } from 'next/navigation';
import { useState as useReactState } from 'react';

export function LoginClient() {
  const { login, user, isLoading } = useAuth();
  const router = useRouter();
  const [isProcessing, setIsProcessing] = useReactState(false);

  const handleAdminLogin = async () => {
    setIsProcessing(true);
    // Attempt login with admin roleOverride. Password field is not used by this button.
    await login('admin@gymflow.com', undefined, 'admin'); 
    setIsProcessing(false);
  };
  
  if (isLoading || user) {
    return null;
  }

  return (
    <div className="space-y-3 pt-4">
      <Button 
        onClick={handleAdminLogin} 
        className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
        size="lg" // Made button larger
        disabled={isProcessing}
      >
        <ShieldCheck className="mr-2 h-5 w-5" />
        Ingresar como Administrador (Demo)
      </Button>
      {/* Instructor and Member login buttons removed */}
    </div>
  );
}
