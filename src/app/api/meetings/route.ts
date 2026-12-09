import { createMeeting, errorResponse } from "@/lib/service";

export async function POST(req: Request) {
  try {
    const { meeting, hostKey } = await createMeeting(await req.json().catch(() => null));
    return Response.json({ id: meeting.id, hostKey }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
