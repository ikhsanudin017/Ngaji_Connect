import { requireActor } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";
import { dashboardData } from "@/services/dashboard";
export async function GET(request: Request) {
  try {
    const actor = await requireActor();
    const p = new URL(request.url).searchParams;
    return Response.json(
      await dashboardData(
        actor,
        p.get("period") ?? undefined,
        p.get("student_id") ?? undefined,
      ),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
