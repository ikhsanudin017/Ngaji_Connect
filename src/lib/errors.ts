import { ZodError } from "zod";
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function fail(status: number, message: string): never {
  throw new AppError(status, message);
}
export function errorResponse(error: unknown) {
  if (error instanceof AppError)
    return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof ZodError)
    return Response.json(
      {
        error: error.issues
          .map((x) => `${x.path.join(".")}: ${x.message}`)
          .join("; "),
      },
      { status: 400 },
    );
  let code: unknown;
  let current: unknown = error;
  for (let i = 0; i < 4 && current && typeof current === "object"; i++) {
    if ("code" in current) code = current.code;
    current = "cause" in current ? current.cause : null;
  }
  if (code === "23505")
    return Response.json(
      { error: "Data yang sama sudah tersimpan." },
      { status: 409 },
    );
  if (code === "23503")
    return Response.json(
      { error: "Data terkait tidak ditemukan atau masih digunakan." },
      { status: 409 },
    );
  if (code === "23514")
    return Response.json(
      { error: "Data tidak memenuhi aturan penyimpanan." },
      { status: 400 },
    );
  if (error instanceof Error && error.message === "DATABASE_NOT_CONFIGURED")
    return Response.json(
      { error: "Database belum dikonfigurasi. Hubungi administrator." },
      { status: 503 },
    );
  console.error("request_failed", {
    code: typeof code === "string" ? code : "internal_error",
  });
  return Response.json(
    { error: "Permintaan belum berhasil. Silakan coba kembali." },
    { status: 500 },
  );
}
export async function body(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 1_048_576)
    fail(413, "Ukuran permintaan terlalu besar");
  const value = await request.text();
  if (value.length > 1_048_576) fail(413, "Ukuran permintaan terlalu besar");
  try {
    return JSON.parse(value);
  } catch {
    fail(400, "Format JSON tidak valid");
  }
}
