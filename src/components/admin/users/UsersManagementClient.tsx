
"use client";

import { useState, useEffect } from "react";
import type { UserProfile, UserRole } from "@/types";
import { Button } from "@/components/ui/button";
import { Loader2, PlusCircle, RefreshCw } from "lucide-react"; // Import RefreshCw
import { UserFormDialog } from "./UserFormDialog";
import { UsersTable } from "./UsersTable";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebaseConfig";
import { collection, onSnapshot, doc, deleteDoc, updateDoc } from "firebase/firestore";
import { useMembers } from "@/hooks/useMembers";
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
  const { members, isLoading: isLoadingMembers } = useMembers(); // Get members

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(true); // Renamed for clarity
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserProfile | null>(null);
  const [isSyncing, setIsSyncing] = useState(false); // State for sync button

  useEffect(() => {
    if (!db) {
      console.error("Firestore no inicializado. No se pueden cargar usuarios.");
      setIsLoadingUsers(false);
      return;
    }
    setIsLoadingUsers(true);
    const usersCollectionRef = collection(db, USERS_COLLECTION);
    const unsubscribe = onSnapshot(usersCollectionRef,
      (snapshot) => {
        const fetchedUsers = snapshot.docs.map(docSnap => ({
          id: docSnap.id,
          ...docSnap.data(),
        } as UserProfile));
        setUsers(fetchedUsers);
        setIsLoadingUsers(false);
      },
      (error) => {
        console.error("Error al obtener usuarios de Firestore:", error);
        toast({ title: "Error al Cargar Usuarios", description: "No se pudieron cargar los usuarios.", variant: "destructive" });
        setIsLoadingUsers(false);
      }
    );
    return () => unsubscribe();
  }, [toast]);

  const handleAddUserSubmit = async (userData: { email: string; password_plain: string; role: 'admin' | 'reception'; displayName?: string }) => {
    const result = await createNewUserWithRole(userData.email, userData.password_plain, userData.role, userData.displayName);
    if (result.success) {
      toast({ title: "Usuario Creado", description: `El usuario ${userData.email} ha sido creado con el rol ${userData.role}.` });
    } else {
      console.log("[UsersManagementClient] Attempting to show error toast for user creation failure. Message:", result.message);
      toast({ title: "Error al Crear Usuario", description: result.message, variant: "destructive" });
    }
  };

  const handleUpdateUserRole = async (userId: string, newRole: UserRole) => {
    if (!db) return;
    try {
      const userDocRef = doc(db, USERS_COLLECTION, userId);
      const dataToUpdate: { role: UserRole; memberId?: string | null } = { role: newRole };

      const userToUpdate = users.find(u => u.id === userId);
      
      if (newRole === 'member') {
        if (userToUpdate?.email) {
          const memberRecord = members.find(m => m.email?.toLowerCase() === userToUpdate.email!.toLowerCase());
          if (memberRecord) {
            dataToUpdate.memberId = memberRecord.id;
          } else {
            toast({ title: "Advertencia", description: `No se encontró un registro de miembro para el correo ${userToUpdate.email}. El rol se cambió, pero no se pudo vincular.`, variant: "destructive", duration: 8000 });
          }
        }
      } else {
        dataToUpdate.memberId = null; // Remove memberId if role is not 'member'
      }
      
      await updateDoc(userDocRef, dataToUpdate);
      toast({ title: "Rol Actualizado", description: `El rol del usuario ha sido cambiado a ${newRole}.` });
    } catch (error) {
      console.error("Error actualizando rol de usuario:", error);
      toast({ title: "Error al Actualizar Rol", description: "No se pudo cambiar el rol del usuario.", variant: "destructive" });
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser || !db) return;
    try {
      const userDocRef = doc(db, USERS_COLLECTION, deletingUser.id);
      await deleteDoc(userDocRef);
      toast({ title: "Documento de Usuario Eliminado", description: `El documento de rol para ${deletingUser.email} ha sido eliminado de Firestore. La cuenta de autenticación de Firebase aún existe.`, variant: "default" });
    } catch (error) {
      console.error("Error al eliminar documento de usuario de Firestore:", error);
      toast({ title: "Error al Eliminar Documento", description: "No se pudo eliminar el documento de rol del usuario de Firestore.", variant: "destructive" });
    }
    setDeletingUser(null);
  };
  
  const handleSyncMembers = async () => {
    setIsSyncing(true);
    let successCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    
    const existingUserEmails = new Set(users.map(u => u.email).filter(Boolean));

    for (const member of members) {
      if (!member.email || !member.dni) {
        skippedCount++;
        continue;
      }
      
      if (existingUserEmails.has(member.email)) {
        skippedCount++;
        continue;
      }

      const result = await createNewUserWithRole(member.email, member.dni, 'member', member.name, member.id);
      if (result.success) {
        successCount++;
      } else {
        if (result.errorCode === 'auth/email-already-in-use') {
          skippedCount++;
          console.warn(`Sync warning for ${member.email}: Auth user already exists but was not in the initial user list. Skipping.`);
        } else {
          errorCount++;
          console.error(`Error creando usuario para miembro ${member.name} (${member.email}): ${result.message}`);
        }
      }
    }
    
    toast({
      title: "Sincronización Completada",
      description: `${successCount} nuevo(s) usuario(s) creado(s). ${skippedCount} miembro(s) omitido(s). ${errorCount} error(es).`,
      duration: 8000
    });
    
    setIsSyncing(false);
  };

  const openFormForAdd = () => {
    setEditingUser(null);
    setIsFormOpen(true);
  };

  const openFormForEdit = (userToEdit: UserProfile) => {
    setEditingUser(userToEdit);
    setIsFormOpen(true);
  };

  const openDeleteConfirm = (userToDelete: UserProfile) => {
    setDeletingUser(userToDelete);
  };

  if (isLoadingUsers || isLoadingMembers) {
    return (
      <div className="flex justify-center items-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Cargando datos del sistema...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
        <Button onClick={handleSyncMembers} variant="outline" disabled={isSyncing}>
          {isSyncing ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 h-4 w-4" />
          )}
          Sincronizar Miembros
        </Button>
        <Button onClick={openFormForAdd}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Añadir Nuevo Usuario
        </Button>
      </div>

      <UsersTable
        users={users}
        onEditRole={openFormForEdit}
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
