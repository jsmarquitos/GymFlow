
import { NextResponse } from 'next/server';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const id = params.id;
  return NextResponse.json({ message: `Member ${id} data` });
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const id = params.id;
  return NextResponse.json({ message: `Member ${id} updated` });
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const id = params.id;
  return NextResponse.json({ message: `Member ${id} deleted` });
}
