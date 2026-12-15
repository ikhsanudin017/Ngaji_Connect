import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { createHmac } from "node:crypto";
import { Client } from "pg";
import { modules } from "../../src/lib/modules";
import type { Role } from "../../src/lib/domain";

// Opt-in visual audit, always run through the isolated PostgreSQL harness.
test.skip(
  process.env.VISUAL_QA !== "1",
  "Set VISUAL_QA=1 with npm run test:e2e",
);
const widths = [1440, 1024, 768, 430, 414, 390, 375, 360, 320];
const password = process.env.E2E_PASSWORD!;
const ids = JSON.parse(process.env.E2E_IDS ?? "{}");

async function resetVisualLoginLimit() {
  const databaseUrl = process.env.DATABASE_URL;
  const secret = process.env.AUTH_SECRET;
  if (!databaseUrl || !secret || !["localhost", "127.0.0.1"].includes(new URL(databaseUrl).hostname)) {
    throw new Error("Visual audit requires the isolated local PostgreSQL harness");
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

async function login(page: Page, role: string) {
  const response = await page.request.post("/api/auth/login", {
    headers: { Origin: "http://localhost:3100" },
    data: { identifier: `test.${role}`, password, remember: false },
  });
  expect(response.ok()).toBeTruthy();
}

async function capture(page: Page, width: number, name: string) {
  await page.locator(".skeleton").first().waitFor({ state: "hidden" });
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  expect(overflow, `${name} overflows at ${width}px`).toBeLessThanOrEqual(1);
  if (name === "santri" && width <= 1199) {
    await expect(page.locator(".mobile-record").first()).toBeVisible();
    await expect(page.locator(".desktop-records")).toBeHidden();
  }
  if (width < 600) {
    const problems = await page.evaluate(() => {
      const visible = (el: HTMLElement) => el.getClientRects().length > 0;
      const selectors = ".mobile-record, .dialog-content, .form-grid, .workflow-guide, .heading-actions, .toolbar, .bottom-nav";
      return Array.from(document.querySelectorAll<HTMLElement>(selectors)).filter(visible).flatMap((el) => {
        const bounds = el.getBoundingClientRect();
        return bounds.left < -1 || bounds.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2
          ? [el.className.toString()]
          : [];
      });
    });
    expect(problems, `${name}: mobile content clipped at ${width}px`).toEqual([]);
  }
  await mkdir(`.local/visual/${width}`, { recursive: true });
  await page.screenshot({
    path: `.local/visual/${width}/${name}.png`,
    fullPage: (await page.getByRole("dialog").count()) === 0,
    animations: "disabled",
  });
}

for (const width of widths) {
  test(`visual audit all pages at ${width}px`, async ({ page }) => {
    test.setTimeout(360_000);
    await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const [name, route] of [
      ["landing", "/"],
      ["registration", "/daftar"],
      ["login", "/login"],
      ["login-pengajar", "/login-pengajar"],
      ["daftar-pengajar", "/daftar-pengajar"],
      ["recovery", "/lupa-password"],
      ["not-found", "/not-a-page"],
      ["offline", "/offline.html"],
    ]) {
      await page.goto(route);
      await capture(page, width, name);
    }
    await resetVisualLoginLimit();
    await login(page, "admin");
    const routes = [
      ["admin", "/dashboard"],
      ...Object.keys(modules)
        .filter((key) => modules[key].read.includes("SUPER_ADMIN"))
        .map((key) => [key, `/dashboard/${key}`]),
      ["weekly", "/dashboard/jadwal/mingguan"],
      ["settings", "/dashboard/pengaturan"],
      ["profile", "/dashboard/profil"],
      ["student-detail", `/dashboard/santri/${ids.student}`],
      ["change-password", "/ganti-password"],
    ];
    for (const [name, route] of routes) {
      await page.goto(route);
      await expect(page.locator("h1").first()).toBeVisible();
      await capture(page, width, name);
      await expect(page.locator(".status-error")).toHaveCount(0);
    }
    await page.goto("/dashboard/santri");
    await page.getByRole("button", { name: "Daftarkan santri" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(
      await page.evaluate(() =>
        Boolean(document.activeElement?.closest('[role="dialog"]')),
      ),
    ).toBe(true);
    await capture(page, width, "student-form");
    await page.getByRole("button", { name: "Tutup", exact: true }).click();
    if (width < 600) {
      for (const moduleKey of ["pengajar", "wali", "jadwal", "tagihan", "pembayaran", "evaluasi", "rapor"]) {
        await page.goto(`/dashboard/${moduleKey}?add=1`);
        await expect(page.getByRole("dialog")).toBeVisible();
        await capture(page, width, `${moduleKey}-create-form`);
        await page.getByRole("button", { name: "Tutup", exact: true }).click();
      }
      await page.goto("/dashboard/santri");
      const record = page.locator(".mobile-record").first();
      await expect(record).toBeVisible();
      for (const action of ["Lihat detail", "Edit data", "Hapus data"]) {
        const button = record.getByRole("button", { name: action });
        await expect(button).toBeVisible();
        await expect(button.locator(".mobile-action-label")).toBeVisible();
        const box = await button.boundingBox();
        expect(box?.width).toBeGreaterThanOrEqual(44);
        expect(box?.height).toBeGreaterThanOrEqual(44);
      }
    }
    await page.goto("/dashboard/jurnal");
    await page.getByRole("button", { name: "Edit data" }).first().click();
    await expect(page.getByLabel("tajwid", { exact: true })).not.toHaveValue(
      "",
    );
    await capture(page, width, "journal-form");
    await page.getByRole("button", { name: "Tutup", exact: true }).click();
    await page.goto("/dashboard/jadwal");
    await page
      .getByRole("button", { name: "Absensi", exact: true })
      .first()
      .click();
    await expect(page.getByLabel("Status kehadiran").first()).toBeVisible();
    await capture(page, width, "attendance-form");
    await page.getByRole("button", { name: "Tutup", exact: true }).click();
    await page.getByRole("button", { name: "Kalender", exact: true }).click();
    await capture(page, width, "calendar");
    await page.goto("/dashboard");
    await page.getByRole("navigation", {name:"Navigasi administrasi",exact:true}).getByRole("button", {name:"Keuangan",exact:true}).click();
    await capture(page, width, "admin-bsi");
    await page.getByRole("button", { name: "Tema & Logo", exact: true }).click();
    await capture(page, width, "admin-tema");
    const roleMap: Record<string, Role> = { student: "SANTRI", teacher: "PENGAJAR", parent: "ORANG_TUA", finance: "BENDAHARA" };
    for (const role of ["student", "teacher", "parent", "finance"]) {
      await page.context().clearCookies();
      await login(page, role);
      await page.goto("/dashboard");
      await capture(page, width, role);
      await expect(page.locator(".status-error")).toHaveCount(0);
      if (width < 600) {
        const allowed = Object.keys(modules).filter((key) => modules[key].read.includes(roleMap[role]));
        for (const key of allowed) {
          await page.goto(`/dashboard/${key}`);
          await expect(page.locator("h1").first()).toBeVisible();
          await capture(page, width, `${role}-${key}`);
          await expect(page.locator(".status-error")).toHaveCount(0);
        }
        for (const [name, route] of [["profile", "/dashboard/profil"], ...(role !== "finance" ? [["weekly", "/dashboard/jadwal/mingguan"], ["student-detail", `/dashboard/santri/${ids.student}`]] : [])]) {
          await page.goto(route);
          await capture(page, width, `${role}-${name}`);
        }
      }
    }
    if (width < 1024) {
      await page.goto("/dashboard/santri");
      await page.getByRole("button", { name: "Buka menu" }).click();
      const drawer = page.getByRole("dialog", { name: "Menu aplikasi" });
      await expect(drawer).toBeVisible();
      await expect(
        drawer.getByRole("button", { name: "Tutup menu" }),
      ).toBeFocused();
      await capture(page, width, "navigation");
      await page.keyboard.press("Shift+Tab");
      await expect(
        drawer.getByRole("button", { name: "Keluar" }),
      ).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(
        page.getByRole("button", { name: "Buka menu" }),
      ).toBeFocused();
      await expect(page.locator(".sidebar")).toHaveAttribute("inert", "");
    }
    expect(errors).toEqual([]);
  });
}

test("dashboard error, empty and loading feedback; reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await resetVisualLoginLimit();
  await login(page, "admin");
  await page.route("**/api/data/santri?*", (route) =>
    route.fulfill({
      status: 503,
      json: { error: "Koneksi uji tidak tersedia" },
    }),
  );
  await page.goto("/dashboard/santri");
  await expect(page.getByRole("alert")).toBeVisible();
  await capture(page, 390, "dashboard-error");
  await page.unroute("**/api/data/santri?*");
  await page.route("**/api/data/santri?*", (route) =>
    route.fulfill({ json: { rows: [], total: 0 } }),
  );
  await page.reload();
  await expect(page.locator(".empty-state, .status-empty").first()).toBeVisible();
  await capture(page, 390, "dashboard-empty");
  await page.unroute("**/api/data/santri?*");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/data/santri?*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.reload();
  await expect(page.locator(".skeleton").first()).toBeVisible();
  expect(
    await page
      .locator(".skeleton")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("none");
  await page.screenshot({
    path: ".local/visual/390/loading.png",
    animations: "disabled",
  });
});
