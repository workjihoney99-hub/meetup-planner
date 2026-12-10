import { errorResponse, verifyHost } from "@/lib/service";

export async function POST(req: Request, ctx: RouteContext<"/api/meetings/[id]/host">) {
  try {
    const { id } = await ctx.params;
    await verifyHost(id, await req.json().catch(() => null));
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
