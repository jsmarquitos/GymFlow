
"use client";

import { useState, useMemo } from "react";
import type { AdminMember } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PlusCircle, Loader2, Search } from "lucide-react";
import { MembersTable } from "./MembersTable";
import { MemberFormDialog } from "./MemberFormDialog";
import { useHierarchyLevels } from "@/hooks/useHierarchyLevels";
import { useSubscriptionPlans } from "@/hooks/useSubscriptionPlans";
import { useMembers } from "@/hooks/useMembers"; 
import { useToast } from "@/hooks/use-toast";
import { useGymSettings } from "@/hooks/useGymSettings";


export function MembersClient() {
  const { members, addMember, updateMember, deleteMember, isLoading: isLoadingMembers } = useMembers();
  const { hierarchyLevels, isLoading: isLoadingHierarchies } = useHierarchyLevels();
  const { plans: availablePlans, isLoading: isLoadingPlans } = useSubscriptionPlans();
  const { settings, isLoading: isLoadingGymSettings } = useGymSettings();
  const { toast } = useToast();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<AdminMember | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  
  const handleAddMemberSubmit = async (memberData: Omit<AdminMember, 'id'>) => {
    await addMember(memberData);
    toast({ title: "Miembro Añadido", description: `El miembro "${memberData.name}" ha sido creado.` });
  };

  const handleUpdateMemberSubmit = async (updatedMemberData: AdminMember) => {
    await updateMember(updatedMemberData);
    toast({ title: "Miembro Actualizado", description: `El miembro "${updatedMemberData.name}" ha sido actualizado.` });
  };

  const handleDeleteMember = async (memberId: string) => {
    const memberToDelete = members.find(m => m.id === memberId);
    await deleteMember(memberId);
    if (memberToDelete) {
      toast({ title: "Miembro Eliminado", description: `El miembro "${memberToDelete.name}" ha sido eliminado.`, variant: "destructive" });
    }
  };

  const openFormForEdit = (member: AdminMember) => {
    setEditingMember(member);
    setIsFormOpen(true);
  };

  const openFormForAdd = () => {
    setEditingMember(null);
    setIsFormOpen(true);
  };

  const filteredMembers = useMemo(() => {
    if (!searchTerm.trim()) {
      return members;
    }
    const lowercasedFilter = searchTerm.toLowerCase();
    return members.filter(member =>
      member.name.toLowerCase().includes(lowercasedFilter) ||
      (member.email && member.email.toLowerCase().includes(lowercasedFilter)) ||
      (member.dni && member.dni.includes(lowercasedFilter))
    );
  }, [members, searchTerm]);

  if (isLoadingMembers || isLoadingHierarchies || isLoadingPlans || isLoadingGymSettings) {
    return (
      <div className="flex justify-center items-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Cargando datos necesarios...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="relative w-full sm:flex-grow md:flex-grow-0 md:w-auto sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Buscar miembro..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 w-full"
          />
        </div>
        <Button onClick={openFormForAdd} className="w-full sm:w-auto">
          <PlusCircle className="mr-2 h-4 w-4" />
          Añadir Miembro
        </Button>
      </div>
      <MembersTable
        members={filteredMembers}
        availablePlans={availablePlans}
        availableHierarchies={hierarchyLevels}
        onEdit={openFormForEdit}
        onDelete={handleDeleteMember}
      />
      <MemberFormDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        member={editingMember}
        availablePlans={availablePlans} // This prop is used by MemberFormDialog
        availableHierarchies={hierarchyLevels}
        onSubmit={editingMember ? handleUpdateMemberSubmit : handleAddMemberSubmit}
      />
    </div>
  );
}
