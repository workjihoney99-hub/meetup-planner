import { errorResponse, joinMeeting } from "@/lib/service";

export async function POST(req: Request, ctx: RouteContext<"/api/meetings/[id]/join">) {
  try {
    const { id } = await ctx.params;
    return Response.json(await joinMeeting(id, await req.json().catch(() => null)));
  } catch (e) {
    return errorResponse(e);
  }
}
