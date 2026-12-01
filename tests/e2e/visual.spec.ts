import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { modules } from "../../src/lib/modules";

// Opt-in visual audit, always run through the isolated PostgreSQL harness.
test.skip(
  process.env.VISUAL_QA !== "1",
  "Set VISUAL_QA=1 with npm run test:e2e",
);
const widths = [1920, 1440, 1024, 768, 390, 360];
const password = process.env.E2E_PASSWORD!;
const ids = JSON.parse(process.env.E2E_IDS ?? "{}");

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
  await mkdir(`.local/visual/${width}`, { recursive: true });
  await page.screenshot({
    path: `.local/visual/${width}/${name}.png`,
    fullPage: (await page.getByRole("dialog").count()) === 0,
    animations: "disabled",
  });
}

for (const width of widths) {
  test(`visual audit all pages at ${width}px`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const [name, route] of [
      ["landing", "/"],
      ["login", "/login"],
      ["recovery", "/lupa-password"],
      ["not-found", "/not-a-page"],
      ["offline", "/offline.html"],
    ]) {
      await page.goto(route);
      await capture(page, width, name);
    }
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
    await page.getByLabel("Periode dashboard").fill("2026-11");
    await expect(page.locator(".recharts-wrapper")).toBeVisible();
    await capture(page, width, "attendance-chart");
    for (const role of ["student", "teacher", "parent", "finance"]) {
      await page.context().clearCookies();
      await login(page, role);
      await page.goto("/dashboard");
      await capture(page, width, role);
      await expect(page.locator(".status-error")).toHaveCount(0);
    }
    if (width < 1024) {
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
  await login(page, "admin");
  await page.route("**/api/dashboard?*", (route) =>
    route.fulfill({
      status: 503,
      json: { error: "Koneksi uji tidak tersedia" },
    }),
  );
  await page.goto("/dashboard");
  await expect(page.getByRole("alert")).toBeVisible();
  await capture(page, 390, "dashboard-error");
  await page.unroute("**/api/dashboard?*");
  await page.route("**/api/dashboard?*", (route) =>
    route.fulfill({ json: {} }),
  );
  await page.reload();
  await expect(page.getByText("Belum ada jadwal mendatang")).toBeVisible();
  await capture(page, 390, "dashboard-empty");
  await page.unroute("**/api/dashboard?*");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/dashboard?*", async (route) => {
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
