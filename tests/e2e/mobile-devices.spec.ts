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
  await page.goto("/login");
  await page.getByLabel("Username atau email").fill(`test.${role}`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  const responsePromise = page.waitForResponse((response) =>
    response.url().endsWith("/api/auth/login") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Masuk ke aplikasi" }).tap();
  const response = await responsePromise;
  expect(response.ok()).toBeTruthy();
  if (webkitOnLocalHttp) {
    // WebKit does not persist Secure cookies on HTTP localhost. The deployed site uses HTTPS.
    const setCookie = await response.headerValue("set-cookie");
    const match = /^([^=;]+)=([^;]+)/.exec(setCookie ?? "");
    expect(match).not.toBeNull();
    await page.context().addCookies([{ name: match![1], value: match![2], url: "http://localhost:3100", httpOnly: true, secure: false, sameSite: "Lax" }]);
    await page.goto("/dashboard");
  }
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator(".bottom-nav a")).toHaveCount(4);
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
      await page.goto("/daftar");
      await expect(page.getByRole("heading", { name: "Ingin mulai mengaji?" })).toBeVisible();
      await page.getByLabel("Nama calon santri").fill(`Calon Santri ${name}`);
      await page.getByLabel("WhatsApp").fill(name === "Android" ? "081234567892" : "081234567893");
      await page.getByLabel(/Saya setuju dihubungi/).check();
      const applicationResponsePromise = page.waitForResponse((response) => response.url().endsWith("/api/applications") && response.request().method() === "POST");
      await page.getByRole("button", { name: "Kirim pendaftaran" }).tap();
      const applicationResponse = await applicationResponsePromise;
      expect(applicationResponse.status()).toBe(201);
      expect((await applicationResponse.json()).id).toBeTruthy();
      await expect(page.getByRole("status")).toContainText("Data sudah diterima");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);

      await login(page, "admin", name === "iPhone");
      await page.goto("/dashboard/pendaftar");
      await expect(page.locator(".mobile-records").getByText(`Calon Santri ${name}`, { exact: true })).toBeVisible();
      await page.getByRole("navigation", { name: "Navigasi cepat" }).getByRole("link").nth(1).tap();
      await expect(page).toHaveURL(/\/dashboard\/jadwal$/);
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
        const quickNav = page.getByRole("navigation", { name: "Navigasi cepat" });
        await quickNav.getByRole("link").nth(1).tap();
        await expect(page.locator("h1").first()).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      }
      await page.setViewportSize({ width: 844, height: 390 });
      await page.goto("/dashboard");
      await expect(page.getByRole("navigation", { name: "Navigasi cepat" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    } finally {
      await browser.close();
    }
  });
}
