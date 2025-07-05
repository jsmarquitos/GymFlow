
"use client";

import React, { useState, useEffect } from 'react';
import type { HierarchyLevel } from "@/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Edit, Trash2, MoreHorizontal, GripVertical } from "lucide-react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface DraggableRowProps {
  level: HierarchyLevel;
  onEdit: (level: HierarchyLevel) => void;
  onDelete: (levelId: string) => void;
}

const DraggableRow: React.FC<DraggableRowProps> = ({ level, onEdit, onDelete }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: level.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 'auto',
  };

  return (
    <TableRow ref={setNodeRef} style={style} className={isDragging ? 'bg-muted shadow-lg' : ''}>
      <TableCell className="w-12 cursor-grab" {...attributes} {...listeners}>
        <GripVertical className="h-5 w-5 text-muted-foreground" />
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
};

interface HierarchyTableProps {
  levels: HierarchyLevel[];
  onEdit: (level: HierarchyLevel) => void;
  onDelete: (levelId: string) => void;
  onOrderChange: (orderedLevels: HierarchyLevel[]) => void;
}

export function HierarchyTable({ levels, onEdit, onDelete, onOrderChange }: HierarchyTableProps) {
  const [items, setItems] = useState<HierarchyLevel[]>([]);

  useEffect(() => {
    setItems(levels);
  }, [levels]);

  const sensors = useSensors(useSensor(PointerSensor));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setItems((currentItems) => {
        const oldIndex = currentItems.findIndex((item) => item.id === active.id);
        const newIndex = currentItems.findIndex((item) => item.id === over.id);
        const newOrder = arrayMove(currentItems, oldIndex, newIndex);
        onOrderChange(newOrder);
        return newOrder;
      });
    }
  }

  if (items.length === 0) {
    return <p className="text-muted-foreground text-center py-8">No hay niveles de jerarquía definidos.</p>;
  }

  return (
    <div className="rounded-md border shadow-sm">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={items.map(item => item.id)} strategy={verticalListSortingStrategy}>
          <Table>
            <TableCaption>Arrastra las filas para cambiar el orden. El cambio se guarda automáticamente.</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12"></TableHead>
                <TableHead>Nombre del Nivel</TableHead>
                <TableHead>Descripción</TableHead>
                <TableHead className="text-right w-[100px]">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((level) => (
                <DraggableRow
                  key={level.id}
                  level={level}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </TableBody>
          </Table>
        </SortableContext>
      </DndContext>
    </div>
  );
}
