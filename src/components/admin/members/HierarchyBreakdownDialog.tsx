"use client";

import { useMemo } from 'react';
import type { AdminMember, HierarchyLevel } from '@/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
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

    // Initialize counts for all existing hierarchies to 0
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
      .filter(item => item.count > 0) // Only show hierarchies with members
      .sort((a, b) => b.count - a.count); // Sort by count descending

    if (unclassifiedCount > 0) {
      chartData.push({
        name: 'Sin Jerarquía',
        count: unclassifiedCount,
      });
    }

    return chartData;
  }, [members, hierarchies]);


  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Desglose de Miembros por Jerarquía</DialogTitle>
          <DialogDescription>
            Visualización de la cantidad de miembros en cada nivel de jerarquía.
          </DialogDescription>
        </DialogHeader>
        <div className="flex-grow min-h-0">
          <ScrollArea className="h-full pr-4">
            <div className="py-4 space-y-4">
              {breakdownData.length > 0 ? (
                <>
                  <Card>
                    <CardContent className="p-2">
                       <HierarchyBreakdownChart data={breakdownData} />
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-semibold mb-2">Lista Detallada</h4>
                      <ul className="space-y-1 text-sm">
                        {breakdownData.map(item => (
                          <li key={item.name} className="flex justify-between items-center p-2 rounded-md hover:bg-muted/50">
                            <span className="font-medium">{item.name}</span>
                            <span className="font-mono bg-primary/10 text-primary font-semibold px-2 py-0.5 rounded-full text-xs">{item.count}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                </>
              ) : (
                <p className="text-center text-muted-foreground py-8">No hay miembros con jerarquías asignadas para mostrar.</p>
              )}
            </div>
          </ScrollArea>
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
