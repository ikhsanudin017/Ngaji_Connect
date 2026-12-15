import { requireActor } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";
import { getPortalDashboardData } from "@/services/portal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const actor = await requireActor();
    return Response.json(await getPortalDashboardData(actor), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
