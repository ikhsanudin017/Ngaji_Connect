export async function api(path: string, method = "GET", data?: unknown) {
  const response = await fetch(path, {
    method,
    headers: data ? { "Content-Type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
    cache: "no-store",
  });
  const result = await response.json();
  if (response.status === 401) {
    window.location.assign("/login");
    throw new Error("Sesi berakhir. Silakan masuk kembali.");
  }
  if (!response.ok)
    throw new Error(result.error ?? "Permintaan tidak berhasil");
  return result;
}
