
"use client";

import { useState } from "react";
import type { AdminMember, SubscriptionPlan, HierarchyLevel } from "@/types";
import { Button } from "@/components/ui/button";
import { PlusCircle, Loader2 } from "lucide-react";
import { MembersTable } from "./MembersTable";
import { MemberFormDialog } from "./MemberFormDialog";
import { MOCK_ADMIN_MEMBERS, MOCK_SUBSCRIPTION_PLANS } from "@/lib/constants"; 
import { useHierarchyLevels } from "@/hooks/useHierarchyLevels";

interface MembersClientProps {
  initialMembers: AdminMember[];
  availablePlans: SubscriptionPlan[];
}

export function MembersClient({ initialMembers, availablePlans }: MembersClientProps) {
  const [members, setMembers] = useState<AdminMember[]>(initialMembers);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<AdminMember | null>(null);
  
  const { hierarchyLevels, isLoading: isLoadingHierarchies } = useHierarchyLevels();

  const handleAddMember = (member: AdminMember) => {
    setMembers(prev => [...prev, { ...member, id: `member_${Date.now()}` }]);
  };

  const handleUpdateMember = (updatedMember: AdminMember) => {
    setMembers(prev => prev.map(m => m.id === updatedMember.id ? updatedMember : m));
  };

  const handleDeleteMember = (memberId: string) => {
    setMembers(prev => prev.filter(m => m.id !== memberId));
  };

  const openFormForEdit = (member: AdminMember) => {
    setEditingMember(member);
    setIsFormOpen(true);
  };

  const openFormForAdd = () => {
    setEditingMember(null);
    setIsFormOpen(true);
  };

  if (isLoadingHierarchies) {
    return (
      <div className="flex justify-center items-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-muted-foreground">Cargando datos necesarios...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openFormForAdd}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Añadir Miembro
        </Button>
      </div>
      <MembersTable
        members={members}
        availablePlans={availablePlans}
        availableHierarchies={hierarchyLevels}
        onEdit={openFormForEdit}
        onDelete={handleDeleteMember}
      />
      <MemberFormDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        member={editingMember}
        availablePlans={availablePlans}
        availableHierarchies={hierarchyLevels}
        onSubmit={editingMember ? handleUpdateMember : handleAddMember}
      />
    </div>
  );
}
