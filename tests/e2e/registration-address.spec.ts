import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { Client } from "pg";

test("offline address is required, saved, and usable on mobile and desktop", async ({ page }) => {
  test.setTimeout(90_000);
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
    await page.goto("/daftar");
    await page.locator("#pub-mode").selectOption("Offline");
    const address = page.locator("#pub-alamat-rumah");
    await expect(address).toBeVisible();
    await expect(address).toHaveAttribute("required", "");
    await expect(page.locator("#pub-maps-url")).toBeVisible();
    expect(await address.evaluate((element) => (element as HTMLTextAreaElement).validity.valueMissing)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await mkdir(".local/visual/registration-address", { recursive: true });
    await page.screenshot({ path: `.local/visual/registration-address/${width}.png`, fullPage: true });
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/daftar");
  await page.locator("#pub-nama").fill("Santri Uji Rumah Offline");
  await page.locator("#pub-hp").fill("081234567891");
  await page.locator("#pub-domisili").fill("Sleman, Yogyakarta");
  await page.locator("#pub-mode").selectOption("Offline");
  await page.locator("#pub-alamat-rumah").fill("Jl. Kenanga No. 10, RT 02/RW 03, Sleman, Yogyakarta");
  await page.locator("#pub-maps-url").fill("https://maps.app.goo.gl/contohLokasi");
  const registration = page.waitForResponse((response) => response.url().endsWith("/api/portal/register-santri") && response.request().method() === "POST");
  await page.getByRole("button", { name: /Buat Akun & Kirim Rincian WA/ }).click();
  const response = await registration;
  expect(response.status()).toBe(201);
  const result = await response.json();
  await expect(page.getByRole("dialog")).toBeVisible();

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || !["localhost", "127.0.0.1"].includes(new URL(databaseUrl).hostname)) {
    throw new Error("This test requires isolated local PostgreSQL");
  }
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const stored = await client.query("select learning_mode, home_address, maps_url from student_profiles where id = $1", [result.id]);
    expect(stored.rows[0]).toMatchObject({
      learning_mode: "Offline",
      home_address: "Jl. Kenanga No. 10, RT 02/RW 03, Sleman, Yogyakarta",
      maps_url: "https://maps.app.goo.gl/contohLokasi",
    });
    const ids = JSON.parse(process.env.E2E_IDS ?? "{}");
    await client.query("insert into teacher_students (teacher_id, student_id) values ($1, $2)", [ids.teacher, result.id]);
  } finally {
    await client.end();
  }

  for (const [identifier, section] of [["test.teacher", "pengajar"], ["test.admin", "admin"]] as const) {
    const login = await page.request.post("/api/auth/login", {
      headers: { Origin: "http://localhost:3100" },
      data: { identifier, password: process.env.E2E_PASSWORD, remember: false },
    });
    expect(login.ok()).toBe(true);
    const dashboard = await page.request.get("/api/portal/dashboard");
    expect(dashboard.ok()).toBe(true);
    const payload = await dashboard.json();
    const student = payload[section].students.find((item: { id: string }) => item.id === result.id);
    expect(student?.homeAddress).toBe("Jl. Kenanga No. 10, RT 02/RW 03, Sleman, Yogyakarta");
    expect(student?.mapsUrl).toBe("https://maps.app.goo.gl/contohLokasi");
  }
});
