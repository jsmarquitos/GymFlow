
// Archivo desactivado para resolver conflictos de rutas dinámicas ('id' !== 'userId')
// Toda la lógica ha sido movida a /src/app/api/members/by-user/[userId]/route.ts
export const dynamic = 'force-dynamic';
export async function GET() { return new Response(null, { status: 404 }); }
