
'use client';

import type { User as AppUserType, UserRole, UserDocument } from '@/types';
import { useRouter, usePathname } from 'next/navigation';
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { auth, db } from '@/lib/firebaseConfig';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
  type User as FirebaseUser
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';

const USERS_COLLECTION = 'users';

interface AuthContextType {
  user: AppUserType | null;
  login: (email: string, password?: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  isLoading: boolean;
  createNewUserWithRole: (email: string, password_plain: string, role: UserRole, displayName?: string) => Promise<{ success: boolean; message?: string; userId?: string }>;
  fetchUserRole: (uid: string) => Promise<UserRole | undefined>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUserType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  const fetchUserRole = useCallback(async (uid: string): Promise<UserRole | undefined> => {
    if (!db) {
      console.error("[AuthContext FETCH_ROLE_ERROR] Firestore 'db' is not initialized! Cannot fetch user role.");
      return undefined;
    }
    try {
      const userDocRef = doc(db, USERS_COLLECTION, uid);
      const userDocSnap = await getDoc(userDocRef);
      if (userDocSnap.exists()) {
        const userData = userDocSnap.data() as UserDocument;
        return userData.role;
      } else {
        console.warn(`[AuthContext FETCH_ROLE_WARN] User document not found in Firestore for UID: ${uid}.`);
        const authUser = auth.currentUser;
        // Special handling for initial admin setup if their Firestore doc is missing
        if (authUser && authUser.email === 'admin@gymflow.com' && authUser.uid === uid) {
            console.log(`[AuthContext FETCH_ROLE_INFO] Admin user ${authUser.email} document not found, creating it.`);
            try {
                await setDoc(userDocRef, {
                    email: authUser.email,
                    role: 'admin',
                    displayName: authUser.displayName || authUser.email?.split('@')[0] || 'Admin',
                    createdAt: serverTimestamp()
                } as UserDocument);
                console.log(`[AuthContext FETCH_ROLE_INFO] Admin user document for ${authUser.email} created successfully.`);
                return 'admin';
            } catch (setDocError) {
                console.error(`[AuthContext FETCH_ROLE_ERROR] Failed to create admin user document for ${authUser.email}:`, setDocError);
                return undefined; // Failed to create doc
            }
        }
        return undefined; // User doc not found and not the special admin case
      }
    } catch (error) {
      console.error("[AuthContext FETCH_ROLE_ERROR] Error fetching user role from Firestore:", error);
      return undefined;
    }
  }, []);


  useEffect(() => {
    console.log('[AuthContext SUBSCRIBER_EFFECT] Setting up onAuthStateChanged listener. Pathname:', pathname);
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      console.log('[AuthContext ON_AUTH_STATE_CHANGED] Auth state changed. Firebase user UID:', firebaseUser ? firebaseUser.uid : 'null');
      setIsLoading(true);
      let appUserToSet: AppUserType | null = null;

      if (firebaseUser) {
        const userRole = await fetchUserRole(firebaseUser.uid);
        console.log(`[AuthContext ON_AUTH_STATE_CHANGED] Fetched role for ${firebaseUser.email}: ${userRole}`);

        appUserToSet = {
          id: firebaseUser.uid,
          email: firebaseUser.email || '',
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Usuario',
          role: userRole,
        };

        // Auto-redirect logic
        if (appUserToSet.role && pathname === '/login') {
            if (appUserToSet.role === 'admin' || appUserToSet.role === 'reception') {
                if (appUserToSet.role === 'admin' && typeof window !== 'undefined') {
                    try {
                        const checkinWindow = window.open('/checkin', '_blank');
                        if (checkinWindow) checkinWindow.focus();
                        else console.warn("[AuthContext ON_AUTH_STATE_CHANGED_WARN] Could not open check-in window. Pop-ups might be blocked.");
                    } catch (e) {
                        console.warn("[AuthContext ON_AUTH_STATE_CHANGED_WARN] Error opening check-in window:", e);
                    }
                }
                router.replace('/admin/members');
            } else if (appUserToSet.role === 'member') {
                 router.replace('/'); // Or /schedule or /profile depending on preference
            }
        }
      } else {
        // No Firebase user, ensure local state is also null
        if (user !== null) { // Only set to null if it wasn't already
            console.log('[AuthContext ON_AUTH_STATE_CHANGED] No Firebase user, clearing local user state.');
        }
      }

      setUser(appUserToSet);
      setIsLoading(false);
      console.log('[AuthContext ON_AUTH_STATE_CHANGED] Finished processing. isLoading set to: false. User set to:', appUserToSet ? appUserToSet.email : 'null');
    });

    return () => {
      console.log('[AuthContext SUBSCRIBER_EFFECT] Cleaning up onAuthStateChanged listener.');
      unsubscribe();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, pathname, fetchUserRole]); // Removed 'user' to prevent potential loops

  const login = useCallback(async (email: string, password?: string): Promise<{ success: boolean; message?: string }> => {
    if (!password) {
      return { success: false, message: 'La contraseña es requerida.' };
    }
    console.log(`[AuthContext LOGIN_ATTEMPT] For email: ${email}`);
    setIsLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      // onAuthStateChanged will handle setting user and role, and redirection.
      return { success: true };
    } catch (error: any) {
      setIsLoading(false);
      let message = 'Error al iniciar sesión. Verifica tus credenciales.';
      if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        message = 'Correo electrónico o contraseña incorrectos.';
      } else if (error.code === 'auth/invalid-email') {
        message = 'El formato del correo electrónico no es válido.';
      }
      console.error("[AuthContext LOGIN_ERROR] Firebase login error:", error.code, error.message);
      return { success: false, message };
    }
  }, []);

  const logout = useCallback(async () => {
    console.log('[AuthContext LOGOUT] Attempting sign out.');
    try {
      await signOut(auth);
      // setUser(null); // Handled by onAuthStateChanged
      router.push('/login');
    } catch (error) {
      console.error("[AuthContext LOGOUT_ERROR] Error during sign out:", error);
    }
  }, [router]);

  const createNewUserWithRole = useCallback(
    async (email: string, password_plain: string, role: UserRole, displayName?: string): Promise<{ success: boolean; message?: string; userId?: string }> => {
      if (!db) {
        console.error("[AuthContext CREATE_USER_ERROR] Firestore 'db' is not initialized!");
        return { success: false, message: "Error: Firestore no está inicializado." };
      }
      console.log(`[AuthContext CREATE_USER_ATTEMPT] Email: ${email}, Role: ${role}`);
      let newFirebaseUser: FirebaseUser | null = null;
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password_plain);
        newFirebaseUser = userCredential.user;
        console.log(`[AuthContext CREATE_USER_SUCCESS_AUTH] Firebase Auth user created: ${newFirebaseUser.uid}`);

        const userDocData: UserDocument = {
          email: newFirebaseUser.email!,
          role: role,
          displayName: displayName || newFirebaseUser.email?.split('@')[0] || 'Nuevo Usuario',
          createdAt: serverTimestamp(),
        };

        try {
            await setDoc(doc(db, USERS_COLLECTION, newFirebaseUser.uid), userDocData);
            console.log(`[AuthContext CREATE_USER_SUCCESS_FIRESTORE] Firestore document created for UID: ${newFirebaseUser.uid}`);
        } catch (firestoreError: any) {
            console.error(`[AuthContext CREATE_USER_ERROR_FIRESTORE] Failed to write user document to Firestore for UID ${newFirebaseUser.uid}:`, firestoreError);
            // Attempt to delete the Firebase Auth user if Firestore doc creation fails to avoid orphaned auth user
            if (newFirebaseUser) {
                console.warn(`[AuthContext CREATE_USER_ROLLBACK_AUTH] Attempting to delete orphaned Firebase Auth user: ${newFirebaseUser.uid}`);
                try {
                    await newFirebaseUser.delete();
                    console.log(`[AuthContext CREATE_USER_ROLLBACK_AUTH] Successfully deleted orphaned Firebase Auth user: ${newFirebaseUser.uid}`);
                } catch (deleteAuthUserError) {
                    console.error(`[AuthContext CREATE_USER_ROLLBACK_AUTH_ERROR] CRITICAL: Failed to delete orphaned Firebase Auth user ${newFirebaseUser.uid}. Manual cleanup required. Error:`, deleteAuthUserError);
                }
            }
            throw firestoreError; // Re-throw to be caught by the outer catch
        }

        return { success: true, message: "Usuario creado exitosamente.", userId: newFirebaseUser.uid };
      } catch (error: any) {
        console.error("[AuthContext CREATE_USER_ERROR] Overall error in createNewUserWithRole:", error);
        let message = "Error al crear el usuario.";
        if (error.code) { // Firebase error codes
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
                case 'permission-denied': // Firestore permission error
                  message = 'Error de permisos al guardar datos del usuario. Contacta al administrador.';
                  break;
                default:
                  message = `Error: ${error.message || error.code}`;
            }
        } else if (error.message) { // Generic error message
            message = error.message;
        }
        console.error(`[AuthContext CREATE_USER_ERROR_FINAL_MESSAGE] Displaying error: ${message}`);
        return { success: false, message: message };
      }
    },
    []
  );

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading, createNewUserWithRole, fetchUserRole }}>
      {children}
    </AuthContext.Provider>
  );
}
