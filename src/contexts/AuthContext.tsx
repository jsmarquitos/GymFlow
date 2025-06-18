
'use client';

import type { User as AppUserType, UserRole, UserDocument } from '@/types'; 
import { useRouter, usePathname } from 'next/navigation';
import { createContext, useState, useEffect, type ReactNode, useCallback } from 'react';
import { auth, db } from '@/lib/firebaseConfig'; 
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  signOut,
  createUserWithEmailAndPassword, // Added for user creation
  type User as FirebaseUser 
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'; // For Firestore operations

const USERS_COLLECTION = 'users';

interface AuthContextType {
  user: AppUserType | null;
  login: (email: string, password?: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>; 
  isLoading: boolean;
  // Added for admin user creation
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
      console.error("Firestore 'db' is not initialized! Cannot fetch user role.");
      return undefined;
    }
    try {
      const userDocRef = doc(db, USERS_COLLECTION, uid);
      const userDocSnap = await getDoc(userDocRef);
      if (userDocSnap.exists()) {
        const userData = userDocSnap.data() as UserDocument;
        return userData.role;
      } else {
        console.warn(`User document not found in Firestore for UID: ${uid}. Defaulting role or handling as appropriate.`);
        // Fallback: Check if it's the hardcoded admin email, this is temporary.
        // The proper way is that all users should have a role doc.
        const authUser = auth.currentUser;
        if (authUser && authUser.email === 'admin@gymflow.com' && authUser.uid === uid) {
            // Create role doc for existing hardcoded admin if it doesn't exist
            await setDoc(userDocRef, { 
                email: authUser.email, 
                role: 'admin', 
                displayName: authUser.displayName || authUser.email?.split('@')[0] || 'Admin',
                createdAt: serverTimestamp() 
            } as UserDocument);
            return 'admin';
        }
        return undefined; // Or 'member' as a default for unknown users
      }
    } catch (error) {
      console.error("Error fetching user role from Firestore:", error);
      return undefined;
    }
  }, []);


  useEffect(() => {
    console.log('[AuthContext EFFECT] Setting up onAuthStateChanged listener.');
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      console.log('[AuthContext onAuthStateChanged] Auth state changed. Firebase user:', firebaseUser ? firebaseUser.uid : 'null');
      setIsLoading(true); // Set loading true while fetching role or processing user
      if (firebaseUser) {
        const userRole = await fetchUserRole(firebaseUser.uid);
        console.log(`[AuthContext onAuthStateChanged] Fetched role for ${firebaseUser.email}: ${userRole}`);
        
        const appUser: AppUserType = {
          id: firebaseUser.uid,
          email: firebaseUser.email || '',
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Usuario',
          role: userRole, 
        };
        setUser(appUser);
        
        if (appUser.role === 'admin' && pathname === '/login') {
          if (typeof window !== 'undefined') { 
            window.open('/checkin', '_blank');
            window.focus(); 
          }
          router.replace('/admin/members');
        } else if ((appUser.role === 'admin' || appUser.role === 'reception') && pathname === '/login') {
           router.replace('/admin/members'); // Reception also goes to admin panel
        }

      } else {
        setUser(null);
      }
      setIsLoading(false);
      console.log('[AuthContext onAuthStateChanged] Finished processing. isLoading:', false, 'User set to:', user ? user.email : 'null');
    });

    return () => {
      console.log('[AuthContext EFFECT] Cleaning up onAuthStateChanged listener.');
      unsubscribe();
    }
  }, [router, pathname, fetchUserRole]); // Added fetchUserRole

  const login = useCallback(async (email: string, password?: string): Promise<{ success: boolean; message?: string }> => {
    if (!password) {
      return { success: false, message: 'La contraseña es requerida.' };
    }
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
      console.error("Firebase login error:", error);
      return { success: false, message };
    }
  }, []); 

  const logout = useCallback(async () => {
    // setIsLoading(true); // isLoading state is handled by onAuthStateChanged
    try {
      await signOut(auth);
      // setUser(null) and setIsLoading(false) will be handled by onAuthStateChanged
      router.push('/login'); 
    } catch (error) {
      console.error("Error during sign out:", error);
      // setIsLoading(false); // Ensure loading is false even on error
    }
  }, [router]);

  const createNewUserWithRole = useCallback(
    async (email: string, password_plain: string, role: UserRole, displayName?: string): Promise<{ success: boolean; message?: string; userId?: string }> => {
      if (!db) {
        return { success: false, message: "Error: Firestore no está inicializado." };
      }
      // This function should only be callable by an admin.
      // We assume the calling context (e.g., an admin panel) has already verified admin privileges.
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password_plain);
        const newFirebaseUser = userCredential.user;

        const userDocData: UserDocument = {
          email: newFirebaseUser.email!,
          role: role,
          displayName: displayName || newFirebaseUser.email?.split('@')[0] || 'Nuevo Usuario',
          createdAt: serverTimestamp(),
        };

        await setDoc(doc(db, USERS_COLLECTION, newFirebaseUser.uid), userDocData);
        
        return { success: true, message: "Usuario creado exitosamente.", userId: newFirebaseUser.uid };
      } catch (error: any) {
        console.error("Error creando nuevo usuario con rol:", error);
        let message = "Error al crear el usuario.";
        if (error.code === 'auth/email-already-in-use') {
          message = 'Este correo electrónico ya está registrado.';
        } else if (error.code === 'auth/weak-password') {
          message = 'La contraseña es demasiado débil. Debe tener al menos 6 caracteres.';
        } else if (error.code === 'auth/invalid-email') {
          message = 'El formato del correo electrónico no es válido.';
        }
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
