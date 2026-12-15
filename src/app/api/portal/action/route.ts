import { checkOrigin, rateLimit, requireActor } from "@/lib/auth";
import { body, errorResponse } from "@/lib/errors";
import { performPortalAction } from "@/services/portal";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const actor = await requireActor();
    await rateLimit(`portal-action:${actor.id}`, 120, 5);
    return Response.json(await performPortalAction(actor, await body(request)));
  } catch (error) {
    return errorResponse(error);
  }
}
