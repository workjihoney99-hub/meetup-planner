import { errorResponse, setFinal } from "@/lib/service";

export async function PUT(req: Request, ctx: RouteContext<"/api/meetings/[id]/final">) {
  try {
    const { id } = await ctx.params;
    await setFinal(id, await req.json().catch(() => null));
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
