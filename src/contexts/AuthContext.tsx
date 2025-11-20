
'use client';

import type { User as AppUserType, UserRole, UserDocument } from '@/types';
import { useRouter, usePathname } from 'next/navigation';
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { auth, db, serverTimestamp, isFirebaseConfigured, firebaseConfig } from '@/lib/firebaseConfig';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User as FirebaseUser
} from 'firebase/auth';
import { doc, getDoc, setDoc, collection, query, where, getDocs, limit, addDoc } from 'firebase/firestore';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth as getTempAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import { FirebaseErrorListener } from '@/components/FirebaseErrorListener'; // Import the listener

const USERS_COLLECTION = 'users';

interface AuthContextType {
  user: AppUserType | null;
  login: (email: string, password?: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  isLoading: boolean;
  createNewUserWithRole: (email: string, password_plain: string, role: UserRole, displayName?: string, memberId?: string) => Promise<{ success: boolean; message?: string; userId?: string; errorCode?: string; }>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

console.log('[AuthContext MODULE LEVEL] src/contexts/AuthContext.tsx loaded');

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUserType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  const fetchUserDocument = useCallback(async (firebaseUser: FirebaseUser): Promise<UserDocument | null> => {
    const uid = firebaseUser.uid;
    if (!db) {
      console.error("[AuthContext FETCH_USER_DOC_ERROR] Firestore 'db' is not initialized! Cannot fetch user document.");
      return null;
    }
    const userDocRef = doc(db, USERS_COLLECTION, uid);

    try {
      const userDocSnap = await getDoc(userDocRef);
      if (userDocSnap.exists()) {
        return userDocSnap.data() as UserDocument;
      }
    } catch (error: any) {
      console.error(`[AuthContext FETCH_USER_DOC_ERROR] Error during getDoc for UID ${uid}:`, error);
    }

    console.warn(`[AuthContext FETCH_USER_DOC_WARN] User document not found for UID: ${uid}. This may happen on first login; a refresh or re-login may be required.`);
    return null;
  }, []);

  const createNewUserWithRole = useCallback(
    async (email: string, password_plain: string, role: UserRole, displayName?: string, memberId?: string): Promise<{ success: boolean; message?: string; userId?: string; errorCode?: string; }> => {
        if (!db) {
            console.error("[AuthContext CREATE_USER_ERROR] Firestore 'db' is not initialized!");
            return { success: false, message: "Error: Firestore no está inicializado." };
        }
        if (!isFirebaseConfigured) {
          console.error("[AuthContext CREATE_USER_ERROR] Firebase is not configured. Cannot create user.");
          return { success: false, message: "Error: Firebase no está configurado." };
        }
        console.log(`[AuthContext CREATE_USER_ATTEMPT] Using isolated app for: Email: ${email}, Role: ${role}`);

        const tempAppName = `auth-worker-${Date.now()}`;
        const tempApp = initializeApp(firebaseConfig, tempAppName);
        const tempAuth = getTempAuth(tempApp);

        try {
            const userCredential = await createUserWithEmailAndPassword(tempAuth, email, password_plain);
            const newFirebaseUser = userCredential.user;
            console.log(`[AuthContext CREATE_USER_SUCCESS_AUTH] Isolated Firebase Auth user created: ${newFirebaseUser.uid}`);
            
            const userDocData: UserDocument = {
                email: newFirebaseUser.email!,
                role: role,
                displayName: displayName || newFirebaseUser.email?.split('@')[0] || 'Nuevo Usuario',
                createdAt: serverTimestamp()
            };
            
            if (role === 'member' && memberId) {
                userDocData.memberId = memberId;
            }
            
            await setDoc(doc(db, USERS_COLLECTION, newFirebaseUser.uid), userDocData);
            console.log(`[AuthContext CREATE_USER_SUCCESS_FIRESTORE] Firestore document created for UID: ${newFirebaseUser.uid}`);

            return { success: true, message: "Usuario creado exitosamente.", userId: newFirebaseUser.uid };

        } catch (error: any) {
            console.error("[AuthContext CREATE_USER_ERROR_DETAILED] Detailed error in createNewUserWithRole:", error);
            let message = "Error al crear el usuario.";
            if (error.code) {
                switch (error.code) {
                    case 'auth/email-already-in-use':
                        message = 'Este correo electrónico ya está registrado.';
                        break;
                    case 'auth/weak-password':
                        message = 'La contraseña es demasiado débil. Debe tener al menos 6 caracteres.';
                        break;
                    case 'auth/invalid-email':
                        message = 'El formato del correo electrónico no es válido.';
                        break;
                    default:
                        message = `Error de Autenticación: ${error.message || error.code || "Error desconocido."}`;
                }
            } else if (error.message) {
                message = error.message;
            }
            console.error(`[AuthContext CREATE_USER_ERROR_FINAL_MESSAGE] Displaying error: ${message}`);
            return { success: false, message: message, errorCode: error.code };
        } finally {
            await deleteApp(tempApp);
            console.log(`[AuthContext CREATE_USER_CLEANUP] Isolated app instance ${tempAppName} deleted.`);
        }
    },
    []
);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      console.warn("[AuthContext] Firebase not configured. Auth services are disabled.");
      setIsLoading(false);
      setUser(null);
      return;
    }

    console.log('[AuthContext SUBSCRIBER_EFFECT] Setting up onAuthStateChanged listener. Pathname:', pathname);
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      console.log('[AuthContext ON_AUTH_STATE_CHANGED] Auth state changed. Firebase user UID:', firebaseUser ? firebaseUser.uid : 'null');
      setIsLoading(true);
      let appUserToSet: AppUserType | null = null;

      if (firebaseUser) {
        console.log(`[AuthContext ON_AUTH_STATE_CHANGED] Firebase user detected: ${firebaseUser.uid}, Email: ${firebaseUser.email}`);
        const userDoc = await fetchUserDocument(firebaseUser);
        console.log(`[AuthContext ON_AUTH_STATE_CHANGED] Document fetched for ${firebaseUser.uid}:`, userDoc);

        appUserToSet = {
          id: firebaseUser.uid,
          email: firebaseUser.email || '',
          name: userDoc?.displayName || firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Usuario',
          role: userDoc?.role,
          memberId: userDoc?.memberId,
        };
        
        if (appUserToSet.role && pathname === '/login') {
            if (appUserToSet.role === 'admin' || appUserToSet.role === 'reception') {
                router.replace('/admin/members');
            } else if (appUserToSet.role === 'member') {
                router.replace('/schedule');
            } else {
                 router.replace('/');
            }
        }
      }

      setUser(appUserToSet);
      setIsLoading(false);
      console.log('[AuthContext ON_AUTH_STATE_CHANGED] Finished processing. isLoading set to: false.');
    });

    return () => {
      console.log('[AuthContext SUBSCRIBER_EFFECT] Cleaning up onAuthStateChanged listener.');
      unsubscribe();
    }
  }, [router, pathname, fetchUserDocument]);

  const login = useCallback(async (email: string, password?: string): Promise<{ success: boolean; message?: string }> => {
    if (!auth) return { success: false, message: "Firebase no está configurado." };
    if (!password) {
      return { success: false, message: 'La contraseña es requerida.' };
    }
    console.log(`[AuthContext LOGIN_ATTEMPT] For email: ${email}`);
    setIsLoading(true);

    try {
      await signInWithEmailAndPassword(auth, email, password);
      // onAuthStateChanged will handle setting user, role, and redirection.
      return { success: true };
    } catch (error: any) {
        setIsLoading(false);
        let message = "Error al iniciar sesión. Verifica tus credenciales.";
        if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
            message = "Correo electrónico o contraseña incorrectos.";
        } else if (error.code === 'auth/invalid-email') {
            message = "El formato del correo electrónico no es válido.";
        }
        console.error("[AuthContext LOGIN_ERROR] Firebase login error:", error.code, error.message);
        return { success: false, message: message };
    }
  }, []);

  const logout = useCallback(async () => {
    if (!auth) return;
    console.log('[AuthContext LOGOUT] Attempting sign out.');
    try {
      await signOut(auth);
      router.push('/login');
      console.log('[AuthContext LOGOUT] Sign out successful, navigated to /login.');
    } catch (error) {
      console.error("[AuthContext LOGOUT_ERROR] Error during sign out:", error);
    }
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading, createNewUserWithRole }}>
      {children}
      <FirebaseErrorListener />
    </AuthContext.Provider>
  );
}

    