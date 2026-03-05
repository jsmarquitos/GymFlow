
import { NextResponse } from 'next/server';

/**
 * Este archivo se ha vaciado para evitar conflictos de rutas con [userId].
 * Next.js no permite múltiples parámetros dinámicos con nombres diferentes en el mismo nivel.
 */
export async function GET() {
  return NextResponse.json({ message: "Utilice la ruta con [userId]" }, { status: 404 });
}
