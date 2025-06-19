
'use client';

import type { User as AppUserType, UserRole, UserDocument, AdminMember } from '@/types';
import { useRouter, usePathname } from 'next/navigation';
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { auth, db, serverTimestamp } from '@/lib/firebaseConfig';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
  type User as FirebaseUser
} from 'firebase/auth';
import { doc, getDoc, setDoc, collection, query, where, getDocs, limit } from 'firebase/firestore';

const USERS_COLLECTION = 'users';
const MEMBERS_COLLECTION = 'members'; // For gym members

interface AuthContextType {
  user: AppUserType | null;
  login: (email: string, password?: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  isLoading: boolean;
  createNewUserWithRole: (email: string, password_plain: string, role: UserRole, displayName?: string) => Promise<{ success: boolean; message?: string; userId?: string }>;
  fetchUserRole: (uid: string) => Promise<UserRole | undefined>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

console.log('[AuthContext MODULE LEVEL] src/contexts/AuthContext.tsx loaded');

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
          return fetchUserRole(uid, retries - 1, delay * 1.5);
        } else {
          const currentAuthUser = auth.currentUser;
          if (currentAuthUser && currentAuthUser.email === 'admin@gymflow.com' && currentAuthUser.uid === uid) {
              console.log(`[AuthContext FETCH_ROLE_INFO] Admin user ${currentAuthUser.email} document not found after retries, attempting to create it.`);
              try {
                  await setDoc(userDocRef, {
                      email: currentAuthUser.email,
                      role: 'admin',
                      displayName: currentAuthUser.displayName || currentAuthUser.email?.split('@')[0] || 'Admin',
                      createdAt: serverTimestamp()
                  } as UserDocument);
                  console.log(`[AuthContext FETCH_ROLE_INFO] Admin user document for ${currentAuthUser.email} created successfully during bootstrap.`);
                  return 'admin';
              } catch (setDocError: any) {
                  console.error(`[AuthContext FETCH_ROLE_ERROR] Failed to create admin user document for ${currentAuthUser.email} during bootstrap: Code: ${setDocError.code}, Message: ${setDocError.message}`, setDocError);
                  return undefined;
              }
          }
          console.error(`[AuthContext FETCH_ROLE_ERROR] User document not found for UID: ${uid} after all retries. No role assigned.`);
          return undefined;
        }
      }
    } catch (error: any) {
      console.error(`[AuthContext FETCH_ROLE_ERROR] Error fetching user role from Firestore for UID ${uid}: Code: ${error.code}, Message: ${error.message}`, error);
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
        
        let memberIdForAppUser: string | undefined = undefined;
        if (userRole === 'member') {
            const userDocRef = doc(db, USERS_COLLECTION, firebaseUser.uid);
            const userDocSnap = await getDoc(userDocRef);
            if (userDocSnap.exists()) {
                memberIdForAppUser = (userDocSnap.data() as UserDocument).memberId;
            }
        }

        appUserToSet = {
          id: firebaseUser.uid,
          email: firebaseUser.email || '',
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Usuario',
          role: userRole,
          memberId: memberIdForAppUser,
        };
        
        console.log(`[AuthContext ON_AUTH_STATE_CHANGED] App user object prepared:`, {id: appUserToSet.id, email: appUserToSet.email, role: appUserToSet.role, memberId: appUserToSet.memberId});

        if (appUserToSet.role && pathname === '/login') {
            console.log(`[AuthContext ON_AUTH_STATE_CHANGED] User with role ${appUserToSet.role} is on login page. Attempting redirect.`);
            if (appUserToSet.role === 'admin' || appUserToSet.role === 'reception') {
                router.replace('/admin/members');
                console.log(`[AuthContext ON_AUTH_STATE_CHANGED] Redirected to /admin/members for role: ${appUserToSet.role}`);
            } else if (appUserToSet.role === 'member') {
                 router.replace('/'); // Members go to home/schedule page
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
      console.log('[AuthContext ON_AUTH_STATE_CHANGED] Finished processing. isLoading set to: false. User set to:', appUserToSet ? {email: appUserToSet.email, role: appUserToSet.role, memberId: appUserToSet.memberId} : 'null');
    });

    return () => {
      console.log('[AuthContext SUBSCRIBER_EFFECT] Cleaning up onAuthStateChanged listener.');
      unsubscribe();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, pathname, fetchUserRole]);

  const login = useCallback(async (email: string, password?: string): Promise<{ success: boolean; message?: string }> => {
    if (!password) {
      return { success: false, message: 'La contraseña es requerida.' };
    }
    console.log(`[AuthContext LOGIN_ATTEMPT] For email: ${email}`);
    setIsLoading(true);

    try {
      // First, try to sign in directly. This handles existing Firebase Auth users (admin, reception, or already converted members).
      await signInWithEmailAndPassword(auth, email, password);
      // onAuthStateChanged will handle setting user, role, and redirection.
      // setIsLoading(false) will be called by onAuthStateChanged.
      return { success: true };
    } catch (error: any) {
      // If direct sign-in fails, check if it's an AdminMember trying to log in for the first time
      // or if it's genuinely invalid credentials.
      if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
        console.log(`[AuthContext LOGIN_INFO] Direct Firebase Auth login failed for ${email} (Code: ${error.code}). Checking if it's a gym member login...`);
        if (!db) {
          setIsLoading(false);
          return { success: false, message: "Error de conexión con la base de datos." };
        }
        try {
          const membersQuery = query(collection(db, MEMBERS_COLLECTION), where("email", "==", email), limit(1));
          const memberSnapshot = await getDocs(membersQuery);

          if (memberSnapshot.empty) {
            setIsLoading(false);
            console.log(`[AuthContext LOGIN_INFO] No AdminMember record found for email: ${email}.`);
            return { success: false, message: 'Correo electrónico o DNI incorrecto.' };
          }

          const adminMemberDoc = memberSnapshot.docs[0];
          const adminMemberData = adminMemberDoc.data() as AdminMember;

          if (adminMemberData.dni !== password) { // Password here is the DNI
            setIsLoading(false);
            console.log(`[AuthContext LOGIN_INFO] AdminMember found for ${email}, but DNI (password) does not match.`);
            return { success: false, message: 'Correo electrónico o DNI incorrecto.' };
          }

          // Valid AdminMember, DNI matches. Create Firebase Auth user and role doc.
          console.log(`[AuthContext LOGIN_INFO] AdminMember ${email} found with matching DNI. Proceeding to create Firebase Auth account and role doc.`);
          try {
            const newUserCredential = await createUserWithEmailAndPassword(auth, email, password); // password is DNI
            const newFirebaseUser = newUserCredential.user;
            console.log(`[AuthContext LOGIN_SUCCESS_MEMBER_CONVERSION_AUTH] New Firebase Auth user created for member: ${newFirebaseUser.uid}`);

            const userDocData: UserDocument = {
              email: newFirebaseUser.email!,
              role: 'member',
              memberId: adminMemberDoc.id,
              displayName: adminMemberData.name,
              createdAt: serverTimestamp(),
            };
            await setDoc(doc(db, USERS_COLLECTION, newFirebaseUser.uid), userDocData);
            console.log(`[AuthContext LOGIN_SUCCESS_MEMBER_CONVERSION_FIRESTORE] Firestore user document created for new member: ${newFirebaseUser.uid}`);
            
            // signInWithEmailAndPassword after creation is not strictly necessary as createUserWithEmailAndPassword also signs the user in.
            // onAuthStateChanged will handle the rest.
            // setIsLoading(false) will be handled by onAuthStateChanged.
            return { success: true };

          } catch (creationError: any) {
            setIsLoading(false);
            console.error("[AuthContext LOGIN_ERROR_MEMBER_CONVERSION] Error during member Firebase Auth/role creation:", creationError);
            let creationMessage = 'Error al activar la cuenta de miembro.';
            if (creationError.code === 'auth/email-already-in-use') {
              // This shouldn't happen if the initial signIn failed with user-not-found, but as a safeguard.
              creationMessage = 'Este correo ya tiene una cuenta de autenticación. Intenta iniciar sesión directamente.';
            }
            return { success: false, message: creationMessage };
          }
        } catch (dbError) {
          setIsLoading(false);
          console.error("[AuthContext LOGIN_ERROR_MEMBER_DB_QUERY] Error querying AdminMember records:", dbError);
          return { success: false, message: "Error al verificar datos del miembro." };
        }
      } else if (error.code === 'auth/invalid-email') {
        setIsLoading(false);
        return { success: false, message: 'El formato del correo electrónico no es válido.' };
      } else {
        setIsLoading(false);
        console.error("[AuthContext LOGIN_ERROR] Unexpected Firebase login error:", error.code, error.message);
        return { success: false, message: 'Error al iniciar sesión. Inténtalo de nuevo.' };
      }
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
        console.log(`[AuthContext CREATE_USER_SUCCESS_AUTH] Firebase Auth user created: ${newFirebaseUser.uid}, Email: ${newFirebaseUser.email}`);

        const userDocData: UserDocument = {
          email: newFirebaseUser.email!,
          role: role,
          displayName: displayName || newFirebaseUser.email?.split('@')[0] || 'Nuevo Usuario',
          createdAt: serverTimestamp()
          // memberId is not set here, as this function is for admin/reception creation
        };
        
        console.log(`[AuthContext CREATE_USER_PRE_FIRESTORE_WRITE_CHECK] 
          Attempting to write to path: /${USERS_COLLECTION}/${newFirebaseUser.uid}
          Data to write: ${JSON.stringify(userDocData)}
          Current auth.currentUser on client *before setDoc*: 
            UID: ${auth.currentUser?.uid} 
            Email: ${auth.currentUser?.email}
          newFirebaseUser (from createUserWithEmailAndPassword) on client:
            UID: ${newFirebaseUser.uid}
            Email: ${newFirebaseUser.email}
          Is auth.currentUser.uid === newFirebaseUser.uid? ${auth.currentUser?.uid === newFirebaseUser.uid}
        `);

        try {
            await setDoc(doc(db, USERS_COLLECTION, newFirebaseUser.uid), userDocData);
            console.log(`[AuthContext CREATE_USER_SUCCESS_FIRESTORE] Firestore document created for UID: ${newFirebaseUser.uid}`);
        } catch (firestoreError: any) {
            console.error(`[AuthContext CREATE_USER_ERROR_FIRESTORE_DETAILED] Firestore setDoc failed for UID ${newFirebaseUser?.uid}. Path: /${USERS_COLLECTION}/${newFirebaseUser?.uid}. Error Code: ${firestoreError.code}, Message: ${firestoreError.message}`, firestoreError);
            if (newFirebaseUser) {
                console.warn(`[AuthContext CREATE_USER_ROLLBACK_AUTH] Attempting to delete orphaned Firebase Auth user: ${newFirebaseUser.uid}`);
                try {
                    await newFirebaseUser.delete();
                    console.log(`[AuthContext CREATE_USER_ROLLBACK_AUTH] Successfully deleted orphaned Firebase Auth user: ${newFirebaseUser.uid}`);
                } catch (deleteAuthUserError: any) {
                    console.error(`[AuthContext CREATE_USER_ROLLBACK_AUTH_ERROR] CRITICAL: Failed to delete orphaned Firebase Auth user ${newFirebaseUser.uid}. Manual cleanup required. Error Code: ${deleteAuthUserError.code}, Message: ${deleteAuthUserError.message}`, deleteAuthUserError);
                }
            }
            throw new Error(`Error al guardar el rol del usuario en Firestore: ${firestoreError.message || 'Error desconocido de Firestore.'}`);
        }
        return { success: true, message: "Usuario creado exitosamente.", userId: newFirebaseUser.uid };

      } catch (error: any) {
        console.error("[AuthContext CREATE_USER_ERROR_DETAILED] Detailed error in createNewUserWithRole:", error);
        let message = "Error al crear el usuario.";
        if (error.code) {
            switch (error.code) {
                case 'auth/email-already-in-use':
                  message = 'Este correo electrónico ya está registrado en Firebase Authentication.';
                  console.error(`[AuthContext CREATE_USER_ERROR_FIREBASE_AUTH] Firebase Authentication reports: email "${email}" is already in use. The user needs to check the Firebase Authentication console to remove it if they wish to re-create it through this app. Error Code: ${error.code}`);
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
