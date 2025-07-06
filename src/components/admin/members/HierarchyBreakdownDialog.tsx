"use client";

import { useMemo } from 'react';
import type { AdminMember, HierarchyLevel } from '@/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { HierarchyBreakdownChart } from './HierarchyBreakdownChart';

interface HierarchyBreakdownDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  members: AdminMember[];
  hierarchies: HierarchyLevel[];
}

export function HierarchyBreakdownDialog({ isOpen, onOpenChange, members, hierarchies }: HierarchyBreakdownDialogProps) {

  const breakdownData = useMemo(() => {
    const counts: Record<string, number> = {};
    let unclassifiedCount = 0;

    hierarchies.forEach(h => {
      counts[h.id] = 0;
    });

    members.forEach(member => {
      if (member.hierarchyId && counts.hasOwnProperty(member.hierarchyId)) {
        counts[member.hierarchyId]++;
      } else {
        unclassifiedCount++;
      }
    });

    const chartData = hierarchies
      .map(h => ({
        name: h.name,
        count: counts[h.id] || 0,
      }))
      .filter(item => item.count > 0);
      

    if (unclassifiedCount > 0) {
      chartData.push({
        name: 'Sin Jerarquía',
        count: unclassifiedCount,
      });
    }
    
    chartData.sort((a,b) => b.count - a.count);

    return chartData;
  }, [members, hierarchies]);


  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Desglose de Miembros por Jerarquía</DialogTitle>
          <DialogDescription>
            Visualización de la cantidad de miembros en cada nivel de jerarquía.
          </DialogDescription>
        </DialogHeader>
        <div className="flex-grow min-h-0 py-4">
            {breakdownData.length > 0 ? (
                <Card className="h-full border-0 shadow-none">
                  <CardContent className="p-0 h-full">
                      <HierarchyBreakdownChart data={breakdownData} />
                  </CardContent>
                </Card>
            ) : (
              <p className="text-center text-muted-foreground py-8">No hay miembros con jerarquías asignadas para mostrar.</p>
            )}
        </div>
        <DialogFooter className="border-t pt-4">
          <DialogClose asChild>
            <Button type="button" variant="outline">Cerrar</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
