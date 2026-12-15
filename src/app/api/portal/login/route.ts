import { z } from "zod";
import { checkOrigin, login } from "@/lib/auth";
import { body, errorResponse } from "@/lib/errors";
import type { Role } from "@/lib/domain";

export const runtime = "nodejs";

const PORTAL_ROLES: Record<"santri" | "pengajar" | "admin", readonly Role[]> = {
  santri: ["SANTRI", "ORANG_TUA"],
  pengajar: ["PENGAJAR"],
  admin: ["SUPER_ADMIN", "BENDAHARA"],
};

export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const input = z
      .object({
        identifier: z.string().trim().min(2).max(254),
        password: z.string().min(1).max(72),
        portal: z.enum(["santri", "pengajar", "admin"]),
        remember: z.boolean().default(false),
      })
      .parse(await body(request));
    const ip = process.env.VERCEL
      ? (request.headers.get("x-vercel-forwarded-for") ?? "unknown")
      : "local";
    const result = await login(
      input.identifier,
      input.password,
      input.remember,
      ip,
      PORTAL_ROLES[input.portal],
    );
    return Response.json({ ok: true, ...result });
  } catch (error) {
    return errorResponse(error);
  }
}
