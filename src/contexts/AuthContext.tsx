
'use client';

import type { User } from '@/types';
import { useRouter } from 'next/navigation';
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
// import { v4 as uuidv4 } from 'uuid'; // No longer needed for registration

// Simularemos una "base de datos" de usuarios en localStorage
// const USERS_STORAGE_KEY = 'gymUsers'; // Simplified, as only admin logs in
// Clave para el usuario actualmente logueado
const CURRENT_USER_STORAGE_KEY = 'currentUser';

interface AuthContextType {
  user: User | null;
  login: (email: string, password?: string, roleOverride?: 'admin') => Promise<{ success: boolean; message?: string }>;
  // register: (name: string, email: string, password?: string) => Promise<{ success: boolean; message?: string }>; // Removed
  logout: () => void;
  isLoading: boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const MOCK_ADMIN_PASS = "admin123";

// Simplified: We no longer manage a list of registerable users for login.
// const getStoredUsers = (): User[] => {
//   if (typeof window === 'undefined') return [];
//   try {
//     const stored = localStorage.getItem(USERS_STORAGE_KEY);
//     return stored ? JSON.parse(stored) : [];
//   } catch (error) {
//     console.error("Error al leer usuarios de localStorage", error);
//     return [];
//   }
// };

// const storeUsers = (users: User[]) => {
//   if (typeof window === 'undefined') return;
//   try {
//     localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
//   } catch (error) {
//     console.error("Error al guardar usuarios en localStorage", error);
//   }
// };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    // Cargar usuario admin mock inicial (no lista completa de usuarios)
    if (typeof window !== 'undefined') {
      // let users = getStoredUsers();
      // if (users.length === 0) {
      //   users = [
      //     { id: 'admin_user', email: 'admin@gymflow.com', role: 'admin', name: 'Admin User' },
      //     // No instructor or member users for login purposes anymore
      //   ];
      //   storeUsers(users);
      // }
      // Cargar usuario actual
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

  const login = useCallback(async (email: string, password?: string, roleOverride?: 'admin'): Promise<{ success: boolean; message?: string }> => {
    setIsLoading(true);
    await new Promise(resolve => setTimeout(resolve, 500)); 

    if (email.toLowerCase() === 'admin@gymflow.com') {
      // For Admin (Demo) button or if password matches
      if (roleOverride === 'admin' || (password && password === MOCK_ADMIN_PASS)) {
        const adminUser: User = { id: 'admin_user', email: 'admin@gymflow.com', role: 'admin', name: 'Admin User' };
        setUser(adminUser);
        localStorage.setItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(adminUser));
        setIsLoading(false);
        router.push('/admin/members'); // Redirect to admin panel
        return { success: true };
      }
    }
    
    setIsLoading(false);
    return { success: false, message: 'Credenciales de administrador incorrectas.' };
  }, [router]);

  // Register function removed

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem(CURRENT_USER_STORAGE_KEY);
    router.push('/login');
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}
