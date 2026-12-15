import {
  randomBytes,
  createHmac,
  timingSafeEqual,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { hash, compare } from "bcryptjs";
import { cookies } from "next/headers";
import { sql } from "drizzle-orm";
import { getDb, type Executor } from "@/db";
import { type Actor, type Role } from "./domain";
import { fail } from "./errors";

export const cookieName = "ngajiconnect_session";
function digest(value: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32)
    throw new Error("AUTH_SECRET harus minimal 32 karakter");
  return createHmac("sha256", secret).update(value).digest("hex");
}
export async function hashPassword(value: string) {
  return hash(value, 12);
}
function vaultKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32)
    throw new Error("AUTH_SECRET harus minimal 32 karakter");
  return createHmac("sha256", secret)
    .update("ngajiconnect:password-vault:v1")
    .digest();
}
export function encryptPassword(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", vaultKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}
export function decryptPassword(stored: unknown) {
  if (typeof stored !== "string" || !stored.startsWith("v1:")) return null;
  const parts = stored.split(":");
  if (parts.length !== 4) return null;
  try {
    const iv = Buffer.from(parts[1], "base64url");
    const tag = Buffer.from(parts[2], "base64url");
    const payload = Buffer.from(parts[3], "base64url");
    const decipher = createDecipheriv("aes-256-gcm", vaultKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(payload), decipher.final()]).toString(
      "utf8",
    );
  } catch {
    return null;
  }
}
export async function audit(
  db: Executor,
  actorId: string | null,
  action: string,
  entity: string,
  entityId?: string,
  metadata: Record<string, unknown> = {},
) {
  await db.execute(
    sql`insert into audit_logs (actor_id,action,entity,entity_id,metadata) values (${actorId},${action},${entity},${entityId ?? null},${JSON.stringify(metadata)}::jsonb)`,
  );
}
export async function rateLimit(key: string, limit = 8, minutes = 15) {
  const result = await getDb()
    .execute(sql`insert into login_limits (key, attempts, reset_at) values (${digest(key)},1,now()+${minutes}*interval '1 minute')
 on conflict (key) do update set attempts=case when login_limits.reset_at<now() then 1 else login_limits.attempts+1 end,
 reset_at=case when login_limits.reset_at<now() then now()+${minutes}*interval '1 minute' else login_limits.reset_at end returning attempts`);
  if (Number(result.rows[0].attempts) > limit)
    fail(429, "Terlalu banyak percobaan. Silakan coba lagi nanti.");
}
export function checkOrigin(request: Request) {
  const expected = process.env.NEXT_PUBLIC_APP_URL;
  if (!expected) fail(503, "Alamat aplikasi belum dikonfigurasi");
  const origin = request.headers.get("origin");
  const expectedOrigin = new URL(expected).origin;
  const localDemoOrigins = process.env.NGAJI_DEMO_MODE === "1"
    ? new Set(["http://localhost:3000", "http://127.0.0.1:3000"])
    : null;
  if (origin !== expectedOrigin && !localDemoOrigins?.has(origin ?? ""))
    fail(403, "Asal permintaan tidak diizinkan");
}
export async function establishSession(userId: string, remember = false) {
  const token = randomBytes(32).toString("base64url");
  const maxAge = remember ? 30 * 86400 : 8 * 3600;
  await getDb().transaction(async (tx) => {
    await tx.execute(
      sql`insert into auth_sessions (user_id,token_hash,expires_at) values (${userId},${digest(token)},now()+${maxAge}*interval '1 second')`,
    );
    await audit(tx, userId, "LOGIN", "users", userId);
  });
  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    ...(remember ? { maxAge } : {}),
  });
}
export async function login(
  identifier: string,
  password: string,
  remember: boolean,
  ip: string,
  expectedRoles?: readonly Role[],
) {
  await rateLimit(`login:ip:${ip}`, 50);
  await rateLimit(`login:user:${identifier.toLowerCase()}`, 8);
  const result = await getDb().execute(
    sql`select id,name,role,password_hash,active,must_change_password from users where username=${identifier.toLowerCase()} or email=${identifier.toLowerCase()} limit 1`,
  );
  const user = result.rows[0];
  // A valid fixed hash equalizes missing-account password work; it is not an account credential.
  const valid = await compare(
    password,
    String(
      user?.password_hash ??
        "$2b$12$C6UzMDM.H6dfI/f/IKcEe.5J7OXPdvJVZEx.SmQ9NpCs3tYzFaCkq",
    ),
  );
  if (!user || !valid || !user.active)
    fail(401, "Username/email atau password tidak sesuai");
  if (expectedRoles && !expectedRoles.includes(user.role as Role))
    fail(403, "Akun ini tidak memiliki akses ke portal tersebut");
  const token = randomBytes(32).toString("base64url");
  const maxAge = remember ? 30 * 86400 : 8 * 3600;
  await getDb().transaction(async (tx) => {
    const fresh = (
      await tx.execute(
        sql`select password_hash,active from users where id=${user.id} for update`,
      )
    ).rows[0];
    if (!fresh?.active || fresh.password_hash !== user.password_hash)
      fail(401, "Akun berubah saat login. Silakan masuk kembali.");
    await tx.execute(
      sql`insert into auth_sessions (user_id,token_hash,expires_at) values (${user.id},${digest(token)},now()+${maxAge}*interval '1 second')`,
    );
    await tx.execute(
      sql`delete from login_limits where key=${digest(`login:user:${identifier.toLowerCase()}`)}`,
    );
    await audit(tx, String(user.id), "LOGIN", "users", String(user.id));
  });
  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    ...(remember ? { maxAge } : {}),
  });
  return {
    mustChangePassword: Boolean(user.must_change_password),
    role: user.role,
    name: String(user.name),
  };
}
export async function getActor(): Promise<Actor | null> {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const result = await getDb().execute(
    sql`select u.id,u.name,u.role,u.must_change_password from auth_sessions s join users u on u.id=s.user_id where s.token_hash=${digest(token)} and s.expires_at>now() and u.active=true limit 1`,
  );
  const u = result.rows[0];
  return u
    ? {
        id: String(u.id),
        name: String(u.name),
        role: u.role as Role,
        mustChangePassword: Boolean(u.must_change_password),
      }
    : null;
}
export async function requireActor(
  allowed?: readonly Role[],
  allowTemporary = false,
) {
  const actor = await getActor();
  if (!actor) fail(401, "Silakan masuk terlebih dahulu");
  if (actor.mustChangePassword && !allowTemporary)
    fail(403, "Ganti password sementara terlebih dahulu");
  if (allowed && !allowed.includes(actor.role))
    fail(403, "Anda tidak memiliki akses ke fitur ini");
  return actor;
}
export async function logout() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token)
    await getDb().execute(
      sql`delete from auth_sessions where token_hash=${digest(token)}`,
    );
  jar.delete(cookieName);
}
export async function changePassword(
  actor: Actor,
  oldPassword: string,
  newPassword: string,
) {
  const db = getDb();
  await db.transaction(async (tx) => {
    const u = (
      await tx.execute(
        sql`select password_hash from users where id=${actor.id} for update`,
      )
    ).rows[0];
    if (!u || !(await compare(oldPassword, String(u.password_hash))))
      fail(400, "Password saat ini tidak sesuai");
    if (await compare(newPassword, String(u.password_hash)))
      fail(400, "Password baru harus berbeda");
    await tx.execute(
      sql`update users set password_hash=${await hashPassword(newPassword)},password_encrypted=${encryptPassword(newPassword)},must_change_password=false,updated_at=now() where id=${actor.id}`,
    );
    await tx.execute(sql`delete from auth_sessions where user_id=${actor.id}`);
    await audit(tx, actor.id, "PASSWORD_CHANGED", "users", actor.id);
  });
  (await cookies()).delete(cookieName);
}
export async function updateOwnAccount(
  actor: Actor,
  input: {
    currentPassword?: string;
    email?: string | null;
    whatsapp?: string | null;
    newPassword?: string | null;
  },
) {
  const db = getDb();
  const nextEmail = input.email?.trim().toLowerCase() || undefined;
  const nextWa = input.whatsapp?.trim() || undefined;
  const nextPassword = input.newPassword?.trim() || undefined;

  if (!nextEmail && !nextWa && !nextPassword) {
    fail(400, "Tidak ada perubahan data akun yang dikirim.");
  }

  let passwordChanged = false;
  await db.transaction(async (tx) => {
    const u = (
      await tx.execute(
        sql`select id, email, password_hash, whatsapp from users where id=${actor.id} for update`,
      )
    ).rows[0];
    if (!u) fail(404, "Akun pengguna tidak ditemukan");

    if ((nextEmail || nextPassword) && !actor.mustChangePassword) {
      if (!input.currentPassword || !(await compare(input.currentPassword, String(u.password_hash)))) {
        fail(400, "Password saat ini diperlukan dan harus sesuai untuk mengubah email atau password.");
      }
    }

    if (nextEmail && nextEmail !== String(u.email ?? "").toLowerCase()) {
      const dup = (
        await tx.execute(
          sql`select id from users where lower(email)=${nextEmail} and id<>${actor.id} limit 1`,
        )
      ).rows[0];
      if (dup) fail(409, "Email tersebut sudah terdaftar pada akun lain.");
    }

    if (nextPassword) {
      if (await compare(nextPassword, String(u.password_hash))) {
        fail(400, "Password baru harus berbeda dari password saat ini.");
      }
      passwordChanged = true;
    }

    await tx.execute(
      sql`update users
          set email = coalesce(${nextEmail ?? null}, email),
              whatsapp = coalesce(${nextWa ?? null}, whatsapp),
              password_hash = ${passwordChanged && nextPassword ? await hashPassword(nextPassword) : String(u.password_hash)},
              password_encrypted = ${passwordChanged && nextPassword ? encryptPassword(nextPassword) : sql`password_encrypted`},
              must_change_password = ${passwordChanged ? false : sql`must_change_password`},
              updated_at = now()
          where id = ${actor.id}`,
    );

    if (actor.role === "SANTRI" && nextWa) {
      await tx.execute(
        sql`update student_profiles set whatsapp=${nextWa}, updated_at=now() where user_id=${actor.id}`,
      );
    }

    await audit(tx, actor.id, "ACCOUNT_SELF_UPDATED", "users", actor.id, {
      emailChanged: Boolean(nextEmail),
      whatsappChanged: Boolean(nextWa),
      passwordChanged,
    });
  });

  return { ok: true, passwordChanged, email: nextEmail ?? null };
}
export function validSecret(
  supplied: string | null,
  expected: string | undefined,
) {
  if (!expected || expected.length < 32 || !supplied) return false;
  const a = Buffer.from(supplied),
    b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

