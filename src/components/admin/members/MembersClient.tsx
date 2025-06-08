
"use client";

import { useState, useMemo } from "react"; // Added useMemo
import type { AdminMember, SubscriptionPlan, HierarchyLevel } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input"; // Added Input
import { PlusCircle, Loader2, Search } from "lucide-react"; // Added Search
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
  const [searchTerm, setSearchTerm] = useState(""); // State for search term
  
  const { hierarchyLevels, isLoading: isLoadingHierarchies } = useHierarchyLevels();

  const handleAddMember = (member: AdminMember) => {
    setMembers(prev => [...prev, { ...member, id: `member_${Date.now()}` }].sort((a,b) => a.name.localeCompare(b.name)));
  };

  const handleUpdateMember = (updatedMember: AdminMember) => {
    setMembers(prev => prev.map(m => m.id === updatedMember.id ? updatedMember : m).sort((a,b) => a.name.localeCompare(b.name)));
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

  const filteredMembers = useMemo(() => {
    if (!searchTerm.trim()) {
      return members;
    }
    const lowercasedFilter = searchTerm.toLowerCase();
    return members.filter(member =>
      member.name.toLowerCase().includes(lowercasedFilter) ||
      (member.email && member.email.toLowerCase().includes(lowercasedFilter)) ||
      (member.dni && member.dni.includes(lowercasedFilter)) // DNI search is direct, not lowercased
    );
  }, [members, searchTerm]);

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
        members={filteredMembers} // Use filtered members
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
