import { errorResponse, saveVotes } from "@/lib/service";

export async function PUT(req: Request, ctx: RouteContext<"/api/meetings/[id]/participants/[pid]/votes">) {
  try {
    const { id, pid } = await ctx.params;
    await saveVotes(id, pid, await req.json().catch(() => null));
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
