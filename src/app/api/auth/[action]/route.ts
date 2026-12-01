import { z } from "zod";
import {
  login,
  logout,
  changePassword,
  requireActor,
  checkOrigin,
  rateLimit,
} from "@/lib/auth";
import { body, errorResponse, fail } from "@/lib/errors";
import { passwordSchema } from "@/lib/validation";
export const runtime = "nodejs";
export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> },
) {
  try {
    checkOrigin(request);
    const { action } = await context.params;
    if (action === "login") {
      const input = z
        .object({
          identifier: z.string().trim().min(3).max(254),
          password: z.string().min(1).max(72),
          remember: z.boolean().default(false),
        })
        .parse(await body(request));
      const ip = process.env.VERCEL
        ? (request.headers.get("x-vercel-forwarded-for") ?? "unknown")
        : "local";
      return Response.json(
        await login(input.identifier, input.password, input.remember, ip),
      );
    }
    if (action === "logout") {
      await logout();
      return Response.json(
        { ok: true },
        { headers: { "Clear-Site-Data": '"cache", "storage"' } },
      );
    }
    if (action === "password") {
      const actor = await requireActor(undefined, true);
      await rateLimit(`password:${actor.id}`, 8);
      const input = z
        .object({
          old_password: z.string().min(1).max(72),
          new_password: passwordSchema,
        })
        .parse(await body(request));
      await changePassword(actor, input.old_password, input.new_password);
      return Response.json({ ok: true });
    }
    fail(404, "Endpoint tidak ditemukan");
  } catch (error) {
    return errorResponse(error);
  }
}
