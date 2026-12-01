import { requireActor } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";
import { previewReminder } from "@/services/reminders";
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    return Response.json(
      await previewReminder(await requireActor(), (await context.params).id),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
