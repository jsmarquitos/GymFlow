
import { NextResponse } from 'next/server';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const id = params.id;
  return NextResponse.json({ message: `Member for user ${id} data` });
}
