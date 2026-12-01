import { requireActor, checkOrigin } from "@/lib/auth";
import { body, errorResponse } from "@/lib/errors";
import { getSettings, saveSettings } from "@/services/settings";
export async function GET() {
  try {
    return Response.json(await getSettings(await requireActor()));
  } catch (error) {
    return errorResponse(error);
  }
}
export async function PATCH(request: Request) {
  try {
    checkOrigin(request);
    return Response.json(
      await saveSettings(await requireActor(), await body(request)),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
