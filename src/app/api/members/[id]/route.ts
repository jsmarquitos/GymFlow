
// Archivo desactivado para resolver conflictos de rutas dinámicas ('id' !== 'userId')
// Toda la lógica ha sido movida a /src/app/api/members/[userId]/route.ts
export const dynamic = 'force-dynamic';
export async function GET() { return new Response(null, { status: 404 }); }
export async function PUT() { return new Response(null, { status: 404 }); }
export async function DELETE() { return new Response(null, { status: 404 }); }
