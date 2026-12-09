import { errorResponse, saveAvailability } from "@/lib/service";

export async function PUT(req: Request, ctx: RouteContext<"/api/meetings/[id]/participants/[pid]/availability">) {
  try {
    const { id, pid } = await ctx.params;
    await saveAvailability(id, pid, await req.json().catch(() => null));
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
