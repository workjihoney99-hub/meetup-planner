import { errorResponse, updatePlaces } from "@/lib/service";

export async function PUT(req: Request, ctx: RouteContext<"/api/meetings/[id]/places">) {
  try {
    const { id } = await ctx.params;
    await updatePlaces(id, await req.json().catch(() => null));
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
