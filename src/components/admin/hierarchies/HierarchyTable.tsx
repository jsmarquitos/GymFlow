
"use client";

import React from "react";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { HierarchyLevel } from "@/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Edit, Trash2, MoreHorizontal, GripVertical } from "lucide-react";

function SortableHierarchyRow({ level, onEdit, onDelete }: { level: HierarchyLevel; onEdit: (level: HierarchyLevel) => void; onDelete: (levelId: string) => void; }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: level.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 'auto',
    opacity: isDragging ? 0.7 : 1,
  };

  return (
    <TableRow ref={setNodeRef} style={style} {...attributes}>
      <TableCell className="w-[50px] text-center">
        <div {...listeners} className="cursor-grab p-2 text-muted-foreground hover:text-foreground">
            <GripVertical className="h-5 w-5" />
        </div>
      </TableCell>
      <TableCell className="font-medium">{level.name}</TableCell>
      <TableCell className="text-sm text-muted-foreground">{level.description || "Sin descripción"}</TableCell>
      <TableCell className="text-right w-[100px]">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0">
              <span className="sr-only">Abrir menú</span>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit(level)}>
              <Edit className="mr-2 h-4 w-4" /> Editar
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onDelete(level.id)} className="text-destructive focus:text-destructive focus:bg-destructive/10">
              <Trash2 className="mr-2 h-4 w-4" /> Eliminar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}


interface HierarchyTableProps {
  levels: HierarchyLevel[];
  onEdit: (level: HierarchyLevel) => void;
  onDelete: (levelId: string) => void;
  onOrderChange: (event: DragEndEvent) => void;
}

export function HierarchyTable({ levels, onEdit, onDelete, onOrderChange }: HierarchyTableProps) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  if (levels.length === 0) {
    return <p className="text-muted-foreground text-center py-8">No hay niveles de jerarquía definidos.</p>;
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onOrderChange}>
        <div className="rounded-md border shadow-sm">
        <Table>
            <TableCaption>Lista de niveles de jerarquía para miembros. Arrastra y suelta para reordenar.</TableCaption>
            <TableHeader>
            <TableRow>
                <TableHead className="w-[50px] text-center"></TableHead>
                <TableHead>Nombre del Nivel</TableHead>
                <TableHead>Descripción</TableHead>
                <TableHead className="text-right w-[100px]">Acciones</TableHead>
            </TableRow>
            </TableHeader>
            <SortableContext items={levels.map(l => l.id)} strategy={verticalListSortingStrategy}>
            <TableBody>
                {levels.map((level) => (
                    <SortableHierarchyRow 
                        key={level.id}
                        level={level}
                        onEdit={onEdit}
                        onDelete={onDelete}
                    />
                ))}
            </TableBody>
            </SortableContext>
        </Table>
        </div>
    </DndContext>
  );
}
