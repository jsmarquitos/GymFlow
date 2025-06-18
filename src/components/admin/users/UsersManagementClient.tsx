
"use client";

import { useState, useEffect, useCallback } from "react";
import type { UserProfile, UserRole } from "@/types"; // UserProfile is like User but role is guaranteed for display
import { Button } from "@/components/ui/button";
import { Loader2, PlusCircle, UserCog } from "lucide-react";
import { UserFormDialog } from "./UserFormDialog";
import { UsersTable } from "./UsersTable";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebaseConfig";
import { collection, getDocs, onSnapshot, doc, deleteDoc, updateDoc } from "firebase/firestore";
import {
  // To delete Firebase Auth user, we'd need Admin SDK on backend or careful client-side re-auth
  // For now, we'll just delete from Firestore. Auth user deletion is more complex and risky from client.
} from 'firebase/auth';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";


const USERS_COLLECTION = 'users';

export function UsersManagementClient() {
  const { createNewUserWithRole } = useAuth();
  const { toast } = useToast();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (!db) {
      console.error("Firestore no inicializado. No se pueden cargar usuarios.");
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const usersCollectionRef = collection(db, USERS_COLLECTION);
    const unsubscribe = onSnapshot(usersCollectionRef,
      (snapshot) => {
        const fetchedUsers = snapshot.docs.map(docSnap => ({
          id: docSnap.id,
          ...docSnap.data(),
        } as UserProfile)); // Assuming doc.data() matches UserProfile structure after role fetch
        setUsers(fetchedUsers);
        setIsLoading(false);
      },
      (error) => {
        console.error("Error al obtener usuarios de Firestore:", error);
        toast({ title: "Error al Cargar Usuarios", description: "No se pudieron cargar los usuarios.", variant: "destructive" });
        setIsLoading(false);
      }
    );
    return () => unsubscribe();
  }, [toast]);

  const handleAddUserSubmit = async (userData: { email: string; password_plain: string; role: UserRole; displayName?: string }) => {
    const result = await createNewUserWithRole(userData.email, userData.password_plain, userData.role, userData.displayName);
    if (result.success) {
      toast({ title: "Usuario Creado", description: `El usuario ${userData.email} ha sido creado con el rol ${userData.role}.` });
      // Firestore onSnapshot will update the table.
    } else {
      console.log("[UsersManagementClient] Attempting to show error toast for user creation failure. Message:", result.message);
      toast({ title: "Error al Crear Usuario", description: result.message, variant: "destructive" });
    }
  };

  const handleUpdateUserRole = async (userId: string, newRole: UserRole) => {
    if (!db) return;
    try {
      const userDocRef = doc(db, USERS_COLLECTION, userId);
      await updateDoc(userDocRef, { role: newRole });
      toast({ title: "Rol Actualizado", description: `El rol del usuario ha sido cambiado a ${newRole}.` });
      // Firestore onSnapshot will update the table.
    } catch (error) {
      console.error("Error actualizando rol de usuario:", error);
      toast({ title: "Error al Actualizar Rol", description: "No se pudo cambiar el rol del usuario.", variant: "destructive" });
    }
  };


  const handleDeleteUser = async () => {
    if (!deletingUser || !db) return;

    // Deleting Firestore user document. Firebase Auth user deletion is complex from client.
    // For a full solution, you'd typically use Firebase Admin SDK on a backend/function.
    // This action will NOT delete the Firebase Authentication user.
    try {
      const userDocRef = doc(db, USERS_COLLECTION, deletingUser.id);
      await deleteDoc(userDocRef);
      toast({ title: "Documento de Usuario Eliminado", description: `El documento de rol para ${deletingUser.email} ha sido eliminado de Firestore. La cuenta de autenticación de Firebase aún existe.`, variant: "default" });
      // onSnapshot will update the table.
    } catch (error) {
      console.error("Error al eliminar documento de usuario de Firestore:", error);
      toast({ title: "Error al Eliminar Documento", description: "No se pudo eliminar el documento de rol del usuario de Firestore.", variant: "destructive" });
    }
    setDeletingUser(null);
  };


  const openFormForAdd = () => {
    setEditingUser(null);
    setIsFormOpen(true);
  };

  const openFormForEdit = (userToEdit: UserProfile) => {
    setEditingUser(userToEdit); // We'll primarily use this for role editing for now.
    setIsFormOpen(true);
  };

  const openDeleteConfirm = (userToDelete: UserProfile) => {
    setDeletingUser(userToDelete);
  };


  if (isLoading) {
    return (
      <div className="flex justify-center items-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Cargando usuarios del sistema...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openFormForAdd}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Añadir Nuevo Usuario
        </Button>
      </div>

      <UsersTable
        users={users}
        onEditRole={openFormForEdit} // Re-purpose edit for role changes for now
        onDelete={openDeleteConfirm}
      />

      <UserFormDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        existingUser={editingUser}
        onSubmitAdd={handleAddUserSubmit}
        onSubmitEditRole={handleUpdateUserRole}
      />

      {deletingUser && (
        <AlertDialog open={!!deletingUser} onOpenChange={(isOpen) => !isOpen && setDeletingUser(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
              <AlertDialogDescription>
                Esta acción eliminará el documento de rol del usuario <strong className="text-foreground">{deletingUser.email}</strong> de Firestore.
                La cuenta de autenticación de Firebase asociada (<strong className="text-primary">NO</strong>) será eliminada por esta acción.
                El usuario podría no poder iniciar sesión correctamente sin su documento de rol.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setDeletingUser(null)}>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteUser} className="bg-destructive hover:bg-destructive/90">
                Eliminar Documento de Rol
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}

