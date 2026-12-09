import { createMeeting, errorResponse } from "@/lib/service";

export async function POST(req: Request) {
  try {
    const m = await createMeeting(await req.json().catch(() => null));
    return Response.json({ id: m.id }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
