import { test, expect, chromium, webkit, devices, type Page } from "@playwright/test";
import { createHmac } from "node:crypto";
import { Client } from "pg";

const password = process.env.E2E_PASSWORD!;

async function resetLoginLimit() {
  const databaseUrl = process.env.DATABASE_URL;
  const secret = process.env.AUTH_SECRET;
  if (!databaseUrl || !secret || !["localhost", "127.0.0.1"].includes(new URL(databaseUrl).hostname)) {
    throw new Error("Mobile device checks require the isolated PostgreSQL harness");
  }
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const key = createHmac("sha256", secret).update("login:ip:local").digest("hex");
    await client.query("delete from login_limits where key = $1", [key]);
  } finally {
    await client.end();
  }
}

async function login(page: Page, role: string, webkitOnLocalHttp: boolean) {
  if (role === "teacher") {
    await page.goto("/login-pengajar", { waitUntil: "networkidle" });
    await page.getByLabel("Email atau Username Pengajar *").fill(`test.${role}`);
    await page.getByLabel("Password Pengajar *", { exact: true }).fill(password);
  } else if (role === "admin" || role === "finance") {
    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Akses Admin" }).tap();
    await page.getByLabel("Username atau Email Admin *").fill(`test.${role}`);
    await page.getByLabel("Password Admin *", { exact: true }).fill(password);
  } else {
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByLabel("Email atau Username Santri / Wali *").fill(`test.${role}`);
    await page.getByLabel("Password *", { exact: true }).fill(password);
  }

  const submitName =
    role === "teacher"
      ? "Verifikasi & Masuk Ruang Mengajar →"
      : role === "admin" || role === "finance"
        ? "Masuk Dashboard Admin →"
        : "Masuk ke Portal Santri →";

  const responsePromise = page.waitForResponse((response) =>
    response.url().endsWith("/api/portal/login") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: submitName }).tap();
  const response = await responsePromise;
  expect(response.ok()).toBeTruthy();
  if (webkitOnLocalHttp) {
    // WebKit does not persist Secure cookies on HTTP localhost. The deployed site uses HTTPS.
    const setCookie = await response.headerValue("set-cookie");
    const match = /^([^=;]+)=([^;]+)/.exec(setCookie ?? "");
    expect(match).not.toBeNull();
    await page
      .waitForURL((url) => ["/dashboard", "/login", "/login-pengajar"].includes(url.pathname), {
        timeout: 5000,
      })
      .catch(() => {});
    await page.context().addCookies([{ name: match![1], value: match![2], url: "http://localhost:3100", httpOnly: true, secure: false, sameSite: "Lax" }]);
    await page.goto("/dashboard", { waitUntil: "networkidle" });
  }
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator("h1").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

for (const [name, deviceName] of [["Android", "Pixel 7"], ["iPhone", "iPhone 13"]] as const) {
  test(`${name} touch flows and compact viewport`, async () => {
    test.setTimeout(180_000);
    await resetLoginLimit();
    const browser = await (name === "iPhone" ? webkit : chromium).launch();
    const device = devices[deviceName];
    const context = await browser.newContext({ ...device, baseURL: "http://localhost:3100" });
    const page = await context.newPage();
    try {
      await page.goto("/daftar", { waitUntil: "networkidle" });
      await expect(
        page.getByRole("heading", { name: "Daftar & Buat Akun Santri Otomatis" }),
      ).toBeVisible();
      await page.locator("#pub-nama").fill(`Calon Santri ${name}`);
      await page.locator("#pub-hp").fill(name === "Android" ? "081234567892" : "081234567893");
      await page.locator("#pub-domisili").fill("Klaten");
      await page.locator("#pub-jadwal").fill("Sore 16.00");
      await expect(page.locator("#pub-nama")).toHaveValue(`Calon Santri ${name}`);
      const registerResponsePromise = page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/portal/register-santri") &&
          response.request().method() === "POST",
      );
      await page.getByRole("button", { name: /Buat Akun Otomatis/ }).tap();
      const registerResponse = await registerResponsePromise;
      expect(registerResponse.status()).toBe(201);
      expect((await registerResponse.json()).username).toBeTruthy();
      const regDialog = page.getByRole("dialog");
      await expect(regDialog).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      await context.clearCookies();

      await login(page, "admin", name === "iPhone");
      await expect(page.getByRole("heading", { name: /Pusat Kendali Admin/ })).toBeVisible();
      await page.goto("/dashboard/jadwal");
      await expect(page.locator(".bottom-nav a")).toHaveCount(4);
      await page.getByRole("button", { name: "Buka menu" }).tap();
      const drawer = page.getByRole("dialog", { name: "Menu aplikasi" });
      await expect(drawer).toBeVisible();
      const advanced = drawer.locator(".nav-advanced > summary").first();
      const advancedBox = await advanced.boundingBox();
      expect(advancedBox?.height).toBeGreaterThanOrEqual(44);
      await drawer.getByRole("link", { name: "Data santri" }).tap();
      await expect(page).toHaveURL(/\/dashboard\/santri$/);
      await page.getByRole("button", { name: "Daftarkan santri" }).tap();
      const dialog = page.getByRole("dialog", { name: /Tambah data santri/ });
      await expect(dialog).toBeVisible();
      await page.setViewportSize({ width: device.viewport.width, height: 480 });
      await dialog.locator(".form-footer").scrollIntoViewIfNeeded();
      const footerBox = await dialog.locator(".form-footer").boundingBox();
      expect(footerBox && footerBox.y >= 0 && footerBox.y < 480).toBeTruthy();
      await page.setViewportSize(device.viewport);
      await dialog.getByRole("button", { name: "Tutup" }).tap();

      for (const role of ["teacher", "student", "parent", "finance"]) {
        // Leave the protected page before clearing its session, so its redirect
        // cannot race the next login navigation.
        await page.goto("about:blank");
        await context.clearCookies();
        await resetLoginLimit();
        await login(page, role, name === "iPhone");
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      }
      await page.setViewportSize({ width: 844, height: 390 });
      await page.goto("/dashboard");
      await expect(page.locator("h1").first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    } finally {
      await browser.close();
    }
  });
}
