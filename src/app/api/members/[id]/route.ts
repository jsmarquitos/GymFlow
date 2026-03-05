
// Archivo desactivado para resolver conflicto de rutas dinámicas con [userId]
export const dynamic = 'force-dynamic';
export async function GET() { return new Response("Conflict Resolved", { status: 404 }); }
