
'use client';

import type { User as AppUserType } from '@/types'; // Renamed to avoid conflict
import { useRouter, usePathname } from 'next/navigation';
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { auth } from '@/lib/firebaseConfig'; // Import auth from your Firebase config
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  signOut,
  type User as FirebaseUser // Type for Firebase user object
} from 'firebase/auth';

const ADMIN_EMAIL = 'admin@gymflow.com'; // Define admin email

interface AuthContextType {
  user: AppUserType | null;
  login: (email: string, password?: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>; // Made logout async
  isLoading: boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUserType | null>(null);
  const [isLoading, setIsLoading] = useState(true); // Start true until first auth check
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser: FirebaseUser | null) => {
      if (firebaseUser) {
        const appUser: AppUserType = {
          id: firebaseUser.uid,
          email: firebaseUser.email || '',
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Usuario',
          role: firebaseUser.email === ADMIN_EMAIL ? 'admin' : undefined,
        };
        setUser(appUser);
        // Redirect admin to admin dashboard if they are on login page
        if (appUser.role === 'admin' && pathname === '/login') {
          // Open checkin in new tab if admin logs in successfully
          if (typeof window !== 'undefined') { // Ensure window is defined (client-side)
            window.open('/checkin', '_blank');
            window.focus(); // Attempt to focus back on the current window
          }
          router.replace('/admin/members');
        }
      } else {
        setUser(null);
      }
      setIsLoading(false);
    });

    return () => unsubscribe(); // Cleanup subscription on unmount
  }, [router, pathname]); // Removed user from dependencies as setUser is stable

  const login = useCallback(async (email: string, password?: string): Promise<{ success: boolean; message?: string }> => {
    if (!password) {
      return { success: false, message: 'La contraseña es requerida.' };
    }
    setIsLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;
      
      const appUser: AppUserType = {
        id: firebaseUser.uid,
        email: firebaseUser.email || '',
        name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Usuario',
        role: firebaseUser.email === ADMIN_EMAIL ? 'admin' : undefined,
      };
      setUser(appUser); // This will trigger the useEffect above if path is /login
      
      // If not on /login page initially, or if the useEffect redirection didn't catch it
      // (e.g. user was already logged in and refreshed, but then re-logins)
      if (appUser.role === 'admin') {
        if (pathname !== '/login') { // Avoid double new tab if already handled by useEffect
            if (typeof window !== 'undefined') {
              window.open('/checkin', '_blank');
              window.focus(); // Attempt to focus back on the current window
            }
        }
        router.replace('/admin/members');
      } else {
        router.replace('/'); 
      }
      // setIsLoading(false) is handled by the onAuthStateChanged effect
      return { success: true };
    } catch (error: any) {
      setIsLoading(false);
      let message = 'Error al iniciar sesión. Verifica tus credenciales.';
      if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        message = 'Correo electrónico o contraseña incorrectos.';
      } else if (error.code === 'auth/invalid-email') {
        message = 'El formato del correo electrónico no es válido.';
      }
      console.error("Firebase login error:", error);
      return { success: false, message };
    }
  }, [router, pathname]); // Removed setIsLoading, setUser from login dependencies

  const logout = useCallback(async () => {
    setIsLoading(true);
    try {
      await signOut(auth);
      setUser(null);
      router.push('/login'); 
    } catch (error) {
      console.error("Error during sign out:", error);
    } finally {
      // setIsLoading(false) is handled by the onAuthStateChanged effect
    }
  }, [router]); // Removed setIsLoading, setUser

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}
