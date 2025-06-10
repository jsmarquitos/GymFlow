
'use client';

import type { User } from '@/types';
import { useRouter } from 'next/navigation';
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';

const CURRENT_USER_STORAGE_KEY = 'currentUser';

interface AuthContextType {
  user: User | null;
  login: (email: string, password?: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  isLoading: boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const MOCK_ADMIN_PASS = "admin123";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    setIsLoading(true);
    if (typeof window !== 'undefined') {
      try {
        const storedCurrentUser = localStorage.getItem(CURRENT_USER_STORAGE_KEY);
        if (storedCurrentUser) {
          setUser(JSON.parse(storedCurrentUser));
        }
      } catch (error) {
        console.error("Error al leer currentUser de localStorage", error);
        localStorage.removeItem(CURRENT_USER_STORAGE_KEY);
      }
    }
    setIsLoading(false);
  }, []);

  const login = useCallback(async (email: string, password?: string): Promise<{ success: boolean; message?: string }> => {
    setIsLoading(true);
    await new Promise(resolve => setTimeout(resolve, 500)); 

    if (email.toLowerCase() === 'admin@gymflow.com' && password === MOCK_ADMIN_PASS) {
      const adminUser: User = { id: 'admin_user_firebase_placeholder', email: 'admin@gymflow.com', role: 'admin', name: 'Administrador del Gimnasio' };
      setUser(adminUser);
      if (typeof window !== 'undefined') {
        localStorage.setItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(adminUser));
      }
      router.push('/admin/members'); 
      setIsLoading(false);
      return { success: true };
    }
    
    setIsLoading(false);
    return { success: false, message: 'Credenciales incorrectas. Por favor, inténtalo de nuevo.' };
  }, [router]);


  const logout = useCallback(() => {
    setUser(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(CURRENT_USER_STORAGE_KEY);
    }
    router.push('/login');
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}
