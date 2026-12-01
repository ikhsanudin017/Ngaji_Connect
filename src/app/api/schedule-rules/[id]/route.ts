import { checkOrigin, requireActor } from "@/lib/auth";
import { body, errorResponse } from "@/lib/errors";
import { reviseSchedule, scheduleRule } from "@/services/academic";
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    return Response.json(
      await scheduleRule(await requireActor(), (await context.params).id),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    checkOrigin(request);
    const actor = await requireActor();
    const { id } = await context.params;
    return Response.json(
      await reviseSchedule(actor, { ...(await body(request)), rule_id: id }),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
