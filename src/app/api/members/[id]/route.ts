
/**
 * @fileOverview This route handler is disabled to resolve Next.js dynamic path naming conflicts.
 * Next.js does not allow different slug names ([id] vs [userId]) for the same dynamic path base.
 * All logic has been consolidated into src/app/api/members/[userId]/route.ts.
 */

export async function GET() { return new Response(null, { status: 404 }); }
export async function PUT() { return new Response(null, { status: 404 }); }
export async function DELETE() { return new Response(null, { status: 404 }); }
