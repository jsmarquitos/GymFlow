
"use client";

import type { HierarchyLevel } from "@/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Edit, Trash2, MoreHorizontal, Award } from "lucide-react";

interface HierarchyTableProps {
  levels: HierarchyLevel[];
  onEdit: (level: HierarchyLevel) => void;
  onDelete: (levelId: string) => void;
}

export function HierarchyTable({ levels, onEdit, onDelete }: HierarchyTableProps) {
  if (levels.length === 0) {
    return <p className="text-muted-foreground text-center py-8">No hay niveles de jerarquía definidos.</p>;
  }

  return (
    <div className="rounded-md border shadow-sm">
      <Table>
        <TableCaption>Lista de niveles de jerarquía para miembros.</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[50px] text-center"><Award className="inline-block h-5 w-5 text-primary" /></TableHead>
            <TableHead className="w-[80px]">Orden</TableHead>
            <TableHead>Nombre del Nivel</TableHead>
            <TableHead>Descripción</TableHead>
            <TableHead className="text-right w-[100px]">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {levels.map((level) => (
            <TableRow key={level.id}>
              <TableCell className="text-center">
                 <div className="flex justify-center items-center w-8 h-8 rounded-full bg-muted mx-auto">
                    <Award className="h-5 w-5 text-primary" />
                  </div>
              </TableCell>
              <TableCell className="font-mono text-center">{level.order ?? 0}</TableCell>
              <TableCell className="font-medium">{level.name}</TableCell>
              <TableCell className="text-sm text-muted-foreground">{level.description || "Sin descripción"}</TableCell>
              <TableCell className="text-right">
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
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
