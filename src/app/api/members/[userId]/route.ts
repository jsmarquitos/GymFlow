
import { NextResponse } from 'next/server';

/**
 * @fileOverview Unified member API route using [userId] slug to avoid Next.js build conflicts.
 */

export async function GET(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  return NextResponse.json({ message: `Member ${userId} data` });
}

export async function PUT(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  return NextResponse.json({ message: `Member ${userId} updated` });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  return NextResponse.json({ message: `Member ${userId} deleted` });
}
