
'use client';

import { useEffect } from 'react';
import { errorEmitter } from '@/firebase/error-emitter';
import type { FirestorePermissionError } from '@/firebase/errors';
import { useToast } from '@/hooks/use-toast';

/**
 * A client-side component that listens for globally emitted Firestore permission errors
 * and displays them to the developer using a toast and throwing an error for the
 * Next.js development overlay.
 */
export function FirebaseErrorListener() {
  const { toast } = useToast();

  useEffect(() => {
    const handleError = (error: FirestorePermissionError) => {
      console.error("Caught a Firestore Permission Error:", error);

      // Show a user-friendly toast.
      toast({
        variant: "destructive",
        title: "Error de Permisos",
        description: "No tienes permiso para realizar esta acción.",
      });

      // Throw the error to make it visible in the Next.js development overlay.
      // This provides the developer with the full context of the error.
      // NOTE: This will be caught by the nearest Next.js error boundary in production.
      throw error;
    };

    errorEmitter.on('permission-error', handleError);

    return () => {
      errorEmitter.removeListener('permission-error', handleError);
    };
  }, [toast]);

  return null; // This component does not render anything.
}

    