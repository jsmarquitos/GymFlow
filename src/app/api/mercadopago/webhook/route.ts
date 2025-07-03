
// This file is intentionally left empty after reverting Mercado Pago integration.
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  return NextResponse.json({ message: 'Not Implemented' }, { status: 501 });
}
