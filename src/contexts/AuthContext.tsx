'use client';

import type { User as AppUserType, UserRole, UserDocument } from '@/types';
import { useRouter, usePathname } from 'next/navigation';
import { createContext, useState, useEffect, type ReactNode, useCallback, useRef } from 'react';
import { auth, db, serverTimestamp, isFirebaseConfigured, firebaseConfig } from '@/lib/firebaseConfig';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User as FirebaseUser
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth as getTempAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import { FirebaseErrorListener } from '@/components/FirebaseErrorListener';

const USERS_COLLECTION = 'users';

interface AuthContextType {
  user: AppUserType | null;
  login: (email: string, password?: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  isLoading: boolean;
  createNewUserWithRole: (email: string, password_plain: string, role: UserRole, displayName?: string, memberId?: string) => Promise<{ success: boolean; message?: string; userId?: string; errorCode?: string; }>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUserType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const isInitialAuthChecked = useRef(false);

  const fetchUserDocument = useCallback(async (firebaseUser: FirebaseUser): Promise<UserDocument | null> => {
    const uid = firebaseUser.uid;
    if (!db) return null;
    const userDocRef = doc(db, USERS_COLLECTION, uid);
    try {
      const userDocSnap = await getDoc(userDocRef);
      if (userDocSnap.exists()) {
        return userDocSnap.data() as UserDocument;
      }
    } catch (error: any) {
      console.error(`[AuthContext] Error fetching user doc:`, error);
    }
    return null;
  }, []);

  const createNewUserWithRole = useCallback(
    async (email: string, password_plain: string, role: UserRole, displayName?: string, memberId?: string): Promise<{ success: boolean; message?: string; userId?: string; errorCode?: string; }> => {
        if (!db || !isFirebaseConfigured) {
          return { success: false, message: "Error: Configuración de Firebase no válida." };
        }
        const tempAppName = `auth-worker-${Date.now()}`;
        const tempApp = initializeApp(firebaseConfig, tempAppName);
        const tempAuth = getTempAuth(tempApp);
        try {
            const userCredential = await createUserWithEmailAndPassword(tempAuth, email, password_plain);
            const newFirebaseUser = userCredential.user;
            const userDocData: UserDocument = {
                email: newFirebaseUser.email!,
                role: role,
                displayName: displayName || newFirebaseUser.email?.split('@')[0] || 'Nuevo Usuario',
                createdAt: serverTimestamp()
            };
            if (role === 'member' && memberId) userDocData.memberId = memberId;
            await setDoc(doc(db, USERS_COLLECTION, newFirebaseUser.uid), userDocData);
            return { success: true, message: "Usuario creado.", userId: newFirebaseUser.uid };
        } catch (error: any) {
            console.error("[AuthContext] Create user error:", error);
            return { success: false, message: error.message || "Error al crear usuario.", errorCode: error.code };
        } finally {
            await deleteApp(tempApp);
        }
    }, []
  );

  // Redirection logic moved to a separate effect to stabilize the main listener
  useEffect(() => {
    if (!isLoading && user && user.role && pathname === '/login') {
      if (user.role === 'admin' || user.role === 'reception') {
        router.replace('/admin/members');
      } else if (user.role === 'member') {
        router.replace('/schedule');
      }
    }
  }, [user, isLoading, pathname, router]);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setIsLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      setIsLoading(true);
      if (firebaseUser) {
        const userDoc = await fetchUserDocument(firebaseUser);
        setUser({
          id: firebaseUser.uid,
          email: firebaseUser.email || '',
          name: userDoc?.displayName || firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Usuario',
          role: userDoc?.role,
          memberId: userDoc?.memberId,
        });
      } else {
        setUser(null);
      }
      setIsLoading(false);
      isInitialAuthChecked.current = true;
    });

    return () => unsubscribe();
  }, [fetchUserDocument]);

  const login = useCallback(async (email: string, password?: string) => {
    if (!auth) return { success: false, message: "Error de configuración." };
    setIsLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password!);
      return { success: true };
    } catch (error: any) {
        setIsLoading(false);
        return { success: false, message: "Credenciales inválidas." };
    }
  }, []);

  const logout = useCallback(async () => {
    if (!auth) return;
    try {
      await signOut(auth);
      router.push('/login');
    } catch (error) {
      console.error("[AuthContext] Logout error:", error);
    }
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading, createNewUserWithRole }}>
      {children}
      <FirebaseErrorListener />
    </AuthContext.Provider>
  );
}