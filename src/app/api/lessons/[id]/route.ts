import { requireActor, checkOrigin } from "@/lib/auth";
import { errorResponse, body } from "@/lib/errors";
import { lessonRoster, saveAttendance } from "@/services/academic";
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    return Response.json({ rows: await lessonRoster(actor, id) });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    checkOrigin(request);
    const actor = await requireActor();
    const { id } = await context.params;
    const input = await body(request);
    return Response.json(
      await saveAttendance(actor, { ...input, session_id: id }),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
