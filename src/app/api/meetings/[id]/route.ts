import { errorResponse, getMeetingView } from "@/lib/service";

export async function GET(_req: Request, ctx: RouteContext<"/api/meetings/[id]">) {
  try {
    const { id } = await ctx.params;
    return Response.json(await getMeetingView(id), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
