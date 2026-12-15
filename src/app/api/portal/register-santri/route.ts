import { checkOrigin } from "@/lib/auth";
import { body, errorResponse } from "@/lib/errors";
import { registerSantriPublic } from "@/services/portal";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const ip = process.env.VERCEL
      ? (request.headers.get("x-vercel-forwarded-for") ?? "unknown")
      : "local";
    return Response.json(await registerSantriPublic(await body(request), ip), {
      status: 201,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
