
'use client';

import type { User as AppUserType, UserRole, UserDocument } from '@/types';
import { useRouter, usePathname } from 'next/navigation';
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { auth, db, serverTimestamp } from '@/lib/firebaseConfig'; // Ensure serverTimestamp is imported
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
  type User as FirebaseUser
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore'; // serverTimestamp comes from firebaseConfig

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

  const fetchUserRole = useCallback(async (uid: string, retries = 3, delay = 600): Promise<UserRole | undefined> => {
    if (!db) {
      console.error("[AuthContext FETCH_ROLE_ERROR] Firestore 'db' is not initialized! Cannot fetch user role.");
      return undefined;
    }
    console.log(`[AuthContext FETCH_ROLE_ATTEMPT] Attempting to fetch role for UID: ${uid}, Retries left: ${retries}`);
    try {
      const userDocRef = doc(db, USERS_COLLECTION, uid);
      const userDocSnap = await getDoc(userDocRef);

      if (userDocSnap.exists()) {
        const userData = userDocSnap.data() as UserDocument;
        console.log(`[AuthContext FETCH_ROLE_SUCCESS] UID: ${uid}, Role: ${userData.role}`);
        return userData.role;
      } else {
        console.warn(`[AuthContext FETCH_ROLE_WARN] User document not found for UID: ${uid}. Retries left: ${retries}`);
        if (retries > 0) {
          await new Promise(resolve => setTimeout(resolve, delay));
          return fetchUserRole(uid, retries - 1, delay * 1.5); // Slightly increase delay
        } else {
          // Specific check for admin@gymflow.com bootstrap only if all retries fail
          const currentAuthUser = auth.currentUser; // Get current Firebase Auth user instance
          if (currentAuthUser && currentAuthUser.email === 'admin@gymflow.com' && currentAuthUser.uid === uid) {
              console.log(`[AuthContext FETCH_ROLE_INFO] Admin user ${currentAuthUser.email} document not found after retries, attempting to create it.`);
              try {
                  await setDoc(userDocRef, {
                      email: currentAuthUser.email,
                      role: 'admin',
                      displayName: currentAuthUser.displayName || currentAuthUser.email?.split('@')[0] || 'Admin',
                      createdAt: serverTimestamp() // Use imported serverTimestamp
                  } as UserDocument);
                  console.log(`[AuthContext FETCH_ROLE_INFO] Admin user document for ${currentAuthUser.email} created successfully during bootstrap.`);
                  return 'admin';
              } catch (setDocError) {
                  console.error(`[AuthContext FETCH_ROLE_ERROR] Failed to create admin user document for ${currentAuthUser.email} during bootstrap:`, setDocError);
                  return undefined;
              }
          }
          console.error(`[AuthContext FETCH_ROLE_ERROR] User document not found for UID: ${uid} after all retries. No role assigned.`);
          return undefined;
        }
      }
    } catch (error) {
      console.error(`[AuthContext FETCH_ROLE_ERROR] Error fetching user role from Firestore for UID ${uid}:`, error);
      return undefined;
    }
  }, []);


  useEffect(() => {
    console.log('[AuthContext SUBSCRIBER_EFFECT] Setting up onAuthStateChanged listener. Pathname:', pathname);
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      console.log('[AuthContext ON_AUTH_STATE_CHANGED] Auth state changed. Firebase user UID:', firebaseUser ? firebaseUser.uid : 'null', 'Email:', firebaseUser ? firebaseUser.email : 'N/A');
      setIsLoading(true);
      let appUserToSet: AppUserType | null = null;

      if (firebaseUser) {
        console.log(`[AuthContext ON_AUTH_STATE_CHANGED] Firebase user detected: ${firebaseUser.uid}, Email: ${firebaseUser.email}`);
        const userRole = await fetchUserRole(firebaseUser.uid);
        console.log(`[AuthContext ON_AUTH_STATE_CHANGED] Role fetched for ${firebaseUser.uid} (${firebaseUser.email}): ${userRole}`);

        appUserToSet = {
          id: firebaseUser.uid,
          email: firebaseUser.email || '',
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Usuario',
          role: userRole,
        };
        
        console.log(`[AuthContext ON_AUTH_STATE_CHANGED] App user object prepared:`, appUserToSet);

        // Redirection logic moved here to ensure role is available
        if (appUserToSet.role && pathname === '/login') {
            console.log(`[AuthContext ON_AUTH_STATE_CHANGED] User with role ${appUserToSet.role} is on login page. Attempting redirect.`);
            if (appUserToSet.role === 'admin' || appUserToSet.role === 'reception') {
                if (appUserToSet.role === 'admin' && typeof window !== 'undefined') {
                    // Consider if opening check-in window is still desired on every admin login
                }
                router.replace('/admin/members');
                console.log(`[AuthContext ON_AUTH_STATE_CHANGED] Redirected to /admin/members for role: ${appUserToSet.role}`);
            } else if (appUserToSet.role === 'member') {
                 router.replace('/');
                 console.log(`[AuthContext ON_AUTH_STATE_CHANGED] Redirected to / for role: member`);
            }
        } else if (appUserToSet.role && pathname.startsWith('/admin') && appUserToSet.role !== 'admin' && appUserToSet.role !== 'reception') {
          console.log(`[AuthContext ON_AUTH_STATE_CHANGED] User with role ${appUserToSet.role} attempting to access admin path ${pathname}. Redirecting to /.`);
          router.replace('/');
        }

      } else {
        console.log('[AuthContext ON_AUTH_STATE_CHANGED] No Firebase user detected (logged out).');
      }

      setUser(appUserToSet);
      setIsLoading(false);
      console.log('[AuthContext ON_AUTH_STATE_CHANGED] Finished processing. isLoading set to: false. User set to:', appUserToSet ? {email: appUserToSet.email, role: appUserToSet.role} : 'null');
    });

    return () => {
      console.log('[AuthContext SUBSCRIBER_EFFECT] Cleaning up onAuthStateChanged listener.');
      unsubscribe();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, pathname, fetchUserRole]); // fetchUserRole is stable due to useCallback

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
      setIsLoading(false); // Set loading false in catch block too
      let message = 'Error al iniciar sesión. Verifica tus credenciales.';
      if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        message = 'Correo electrónico o contraseña incorrectos.';
        console.log(`[AuthContext LOGIN_INFO] Caught invalid credential error for email: ${email}. This is handled and will be shown to the user.`);
      } else if (error.code === 'auth/invalid-email') {
        message = 'El formato del correo electrónico no es válido.';
      } else {
        console.error("[AuthContext LOGIN_ERROR] Unexpected Firebase login error:", error.code, error.message);
      }
      return { success: false, message };
    }
  }, []);

  const logout = useCallback(async () => {
    console.log('[AuthContext LOGOUT] Attempting sign out.');
    try {
      await signOut(auth);
      // User will be set to null by onAuthStateChanged
      router.push('/login');
      console.log('[AuthContext LOGOUT] Sign out successful, navigated to /login.');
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
          createdAt: serverTimestamp(), // Use imported serverTimestamp
        };

        try {
            await setDoc(doc(db, USERS_COLLECTION, newFirebaseUser.uid), userDocData);
            console.log(`[AuthContext CREATE_USER_SUCCESS_FIRESTORE] Firestore document created for UID: ${newFirebaseUser.uid}`);
        } catch (firestoreError: any) {
            console.error(`[AuthContext CREATE_USER_ERROR_FIRESTORE] Failed to write user document to Firestore for UID ${newFirebaseUser?.uid}:`, firestoreError);
            if (newFirebaseUser) {
                console.warn(`[AuthContext CREATE_USER_ROLLBACK_AUTH] Attempting to delete orphaned Firebase Auth user: ${newFirebaseUser.uid}`);
                try {
                    await newFirebaseUser.delete();
                    console.log(`[AuthContext CREATE_USER_ROLLBACK_AUTH] Successfully deleted orphaned Firebase Auth user: ${newFirebaseUser.uid}`);
                } catch (deleteAuthUserError) {
                    console.error(`[AuthContext CREATE_USER_ROLLBACK_AUTH_ERROR] CRITICAL: Failed to delete orphaned Firebase Auth user ${newFirebaseUser.uid}. Manual cleanup required. Error:`, deleteAuthUserError);
                }
            }
            // Throw a more specific error to be caught by the outer try-catch
            throw new Error(`Error al guardar el rol del usuario en Firestore: ${firestoreError.message || 'Error desconocido de Firestore.'}`);
        }

        // After successful creation of Auth user and Firestore doc,
        // onAuthStateChanged should pick up this new user.
        // We don't need to manually set user here, but we can signal success.
        return { success: true, message: "Usuario creado exitosamente.", userId: newFirebaseUser.uid };

      } catch (error: any) {
        console.error("[AuthContext CREATE_USER_ERROR_DETAILED] Detailed error in createNewUserWithRole:", error);
        let message = "Error al crear el usuario.";
        if (error.code) { // Firebase Auth errors
            switch (error.code) {
                case 'auth/email-already-in-use':
                  message = 'Este correo electrónico ya está registrado en Firebase Authentication.';
                  console.error(`[AuthContext CREATE_USER_ERROR_FIREBASE_AUTH] Firebase Authentication reports: email "${email}" is already in use. The user needs to check the Firebase Authentication console to remove it if they wish to re-create it through this app.`);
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
        } else if (error.message) { // Custom errors or Firestore errors re-thrown
            message = error.message;
        }
        console.error(`[AuthContext CREATE_USER_ERROR_FINAL_MESSAGE] Displaying error: ${message}`);
        return { success: false, message: message };
      }
    },
    [] // Dependencies for useCallback
  );

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading, createNewUserWithRole, fetchUserRole }}>
      {children}
    </AuthContext.Provider>
  );
}
