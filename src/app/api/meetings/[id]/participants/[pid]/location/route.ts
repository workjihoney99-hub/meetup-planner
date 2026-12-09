import { errorResponse, saveLocation } from "@/lib/service";

export async function PUT(req: Request, ctx: RouteContext<"/api/meetings/[id]/participants/[pid]/location">) {
  try {
    const { id, pid } = await ctx.params;
    await saveLocation(id, pid, await req.json().catch(() => null));
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
