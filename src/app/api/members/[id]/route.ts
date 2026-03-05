
import { NextResponse } from 'next/server';

/**
 * @fileOverview This route handler is disabled to resolve Next.js dynamic path naming conflicts.
 * The folder [id] conflicts with [userId] at the same hierarchical level.
 * All logic has been consolidated into src/app/api/members/[userId]/route.ts.
 */

export async function GET() {
  return NextResponse.json({ error: "Ruta deshabilitada. Use /api/members/[userId]" }, { status: 404 });
}

export async function PUT() {
  return NextResponse.json({ error: "Ruta deshabilitada. Use /api/members/[userId]" }, { status: 404 });
}

export async function DELETE() {
  return NextResponse.json({ error: "Ruta deshabilitada. Use /api/members/[userId]" }, { status: 404 });
}
