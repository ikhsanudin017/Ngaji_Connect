import { test, expect, type Page } from "@playwright/test";
import ExcelJS from "exceljs";
const password = process.env.E2E_PASSWORD!;
const ids = JSON.parse(process.env.E2E_IDS ?? "{}");
async function login(page: Page, user: string) {
  if (user === "teacher") {
    await page.goto("/login-pengajar");
    await page.getByLabel("Email atau Username Pengajar *").fill(`test.${user}`);
    await page.getByLabel("Password Pengajar *", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Verifikasi & Masuk Ruang Mengajar →" }).click();
  } else if (user === "admin" || user === "finance") {
    await page.goto("/");
    await page.getByRole("button", { name: "Akses Admin" }).click();
    await page.getByLabel("Username atau Email Admin *").fill(`test.${user}`);
    await page.getByLabel("Password Admin *", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Masuk Dashboard Admin →" }).click();
  } else {
    await page.goto("/login");
    await page.getByLabel("Email atau Username Santri / Wali *").fill(`test.${user}`);
    await page.getByLabel("Password *", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Masuk ke Portal Santri →" }).click();
  }
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator("h1").first()).toBeVisible();
}
test("public landing, login and PWA assets", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Pendampingan Ngaji Privat",
  );
  await expect(page.getByText("4 Program Ngaji Privat")).toBeVisible();
  await expect(page.getByText("Program 01")).toBeVisible();
  await expect(page.locator("#pub-nama")).toHaveCount(0);
  await expect(page.locator('main a[href="/daftar"]').first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Hubungi Pengelola" })).toHaveAttribute(
    "href",
    "https://wa.me/6285236774235",
  );
  const programLink = page.locator('#program a[href^="/daftar?program="]').first();
  const expectedProgramHref = (await programLink.getAttribute("href")) ?? "";
  const expectedProgramId = new URLSearchParams(expectedProgramHref.split("?")[1] ?? "").get("program") ?? "";
  await programLink.click();
  await expect(page).toHaveURL(/\/daftar\?program=/);
  await expect(page.locator("#pub-program")).toHaveValue(expectedProgramId);
  await page.goto("/daftar");
  await expect(
    page.getByRole("heading", { name: "Daftar & Buat Akun Santri Otomatis" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Buat Akun Otomatis/ }),
  ).toBeVisible();
  await page.goto("/login-pengajar");
  await expect(page.getByRole("heading", { name: "Masuk Portal Pengajar" })).toBeVisible();
  await page.goto("/daftar-pengajar");
  await expect(page.getByRole("heading", { name: "Daftar Ustadz / Ustadzah Baru" })).toBeVisible();
  const application = await request.post("/api/applications", {
    headers: { origin: "http://localhost:3100" },
    data: {
      name: "Calon Santri E2E",
      whatsapp: "081234567890",
      program_interest: "TAHSIN",
      consent: true,
    },
  });
  expect(application.status()).toBe(201);
  await expect(page.locator("body")).not.toContainText("test.student");
  expect((await request.get("/manifest.webmanifest")).ok()).toBeTruthy();
  expect((await request.get("/icons/icon-192.png")).ok()).toBeTruthy();
  expect((await request.get("/api/data/santri")).status()).toBe(401);
  expect((await request.get("/api/portal/dashboard")).status()).toBe(401);
  expect((await request.get("/api/cron/daily")).status()).toBe(401);
});
test("public registration remains usable on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/daftar");
  await expect(
    page.getByRole("heading", { name: "Daftar & Buat Akun Santri Otomatis" }),
  ).toBeVisible();
  await expect(page.locator("#pub-nama")).toBeVisible();
  await expect(page.getByRole("button", { name: /Buat Akun Otomatis/ })).toBeVisible();
  const controls = page.locator("form input:not([type=checkbox]):not([type=hidden]), form select");
  for (const control of await controls.all()) {
    if (await control.isVisible()) {
      const fontSize = await control.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
      expect(fontSize).toBeGreaterThanOrEqual(16);
    }
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true);
});
test("public header and footer remain compact on Android widths", async ({ page }) => {
  for (const width of [320, 390, 617, 767]) {
    await page.setViewportSize({ width, height: 844 });
    for (const route of ["/", "/daftar", "/login", "/login-pengajar"]) {
      await page.goto(route);
      const headerBox = await page.locator("header").first().boundingBox();
      const footerBox = await page.locator("footer").first().boundingBox();
      expect(headerBox && headerBox.width >= width - 1 && headerBox.height <= 120).toBe(true);
      expect(footerBox && footerBox.height <= 220).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
});
for (const user of ["admin", "teacher", "student", "parent", "finance"])
  test(`login and logout ${user}`, async ({ page }) => {
    await login(page, user);
    await page.getByRole("button", { name: "Keluar", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    expect((await page.request.get("/api/data/santri")).status()).toBe(401);
  });
test("ownership, export protection and published PDF", async ({ page }) => {
  await login(page, "student");
  expect(
    (
      await page.request.get(`/api/data/jurnal?student_id=${ids.other}`)
    ).status(),
  ).toBe(404);
  expect(
    (
      await page.request.get(`/api/export/tagihan?student_id=${ids.other}`)
    ).status(),
  ).toBe(404);
  const pdf = await page.request.get(
    `/api/export/rapor?id=${ids.report}&format=pdf`,
  );
  expect(pdf.ok()).toBeTruthy();
  expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");
  expect(pdf.headers()["cache-control"]).toContain("no-store");
  const xlsx = await page.request.get("/api/export/tagihan?format=xlsx");
  expect(xlsx.ok()).toBeTruthy();
  expect((await xlsx.body()).subarray(0, 2).toString()).toBe("PK");
});
test("teacher finance and treasurer academic endpoints forbidden", async ({
  page,
}) => {
  await login(page, "teacher");
  expect((await page.request.get("/api/data/tagihan")).status()).toBe(403);
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await login(page, "finance");
  expect((await page.request.get("/api/data/jurnal")).status()).toBe(403);
});
test("CSRF protection and admin CRUD", async ({ page }) => {
  await login(page, "admin");
  const bad = await page.request.post("/api/data/program", {
    headers: { Origin: "https://evil.example" },
    data: { name: "Bad", kind: "QURAN", active: true },
  });
  expect(bad.status()).toBe(403);
  await page.goto("/dashboard/program");
  await page.getByRole("button", { name: "Tambah data" }).click();
  await page.getByLabel("Nama", { exact: false }).fill("Program dari browser");
  await page.getByLabel("Jenis pembelajaran").selectOption("IQRA");
  await page.getByRole("button", { name: "Simpan data" }).click();
  await expect(
    page.getByRole("cell", { name: "Program dari browser" }),
  ).toBeVisible();
});
test("journal editor loads scores and persists changes", async ({ page }) => {
  await login(page, "teacher");
  await page.goto("/dashboard/jurnal");
  await page.getByRole("button", { name: "Edit data" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("tajwid", { exact: true })).toHaveValue("5");
  await dialog.getByLabel("tajwid", { exact: true }).selectOption("4");
  await dialog
    .getByLabel("Materi yang dipelajari")
    .fill("Bacaan diperbarui lewat browser");
  await dialog.getByRole("button", { name: "Simpan catatan" }).click();
  await expect(dialog).toBeHidden();
  const journal = await (await page.request.get("/api/data/jurnal")).json();
  expect(
    journal.rows.find((r: { id: string }) => r.id === ids.journal).scores
      .tajwid,
  ).toBe(4);
});
test("recurring rule editor and date filtering", async ({ page }) => {
  await login(page, "teacher");
  await page.goto("/dashboard/jadwal");
  await page.getByLabel("Dari tanggal").fill(ids.mon1);
  await page.getByLabel("Sampai tanggal").fill(ids.mon1);
  const row = page.getByRole("row").filter({ hasText: "13.00" }).first();
  await row.getByRole("button", { name: "Ubah pola", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Jam mulai (WIB)")).toHaveValue("13:00");
  await dialog.getByLabel("Tanggal mulai").fill(ids.mon2);
  await dialog.getByLabel("Jam mulai (WIB)").fill("14:00");
  await dialog.getByRole("button", { name: "Simpan data" }).click();
  await expect(dialog).toBeHidden();
  const data = await (
    await page.request.get(`/api/data/jadwal?from=${ids.mon2}&to=${ids.mon2}`)
  ).json();
  expect(
    data.rows.some(
      (r: { starts_at: string; status: string }) =>
        new Date(r.starts_at).toISOString().includes("07:00:00") &&
        r.status === "TERJADWAL",
    ),
  ).toBe(true);
});
test("Excel student import is persisted and duplicate batch rolls back", async ({
  page,
}) => {
  await login(page, "admin");
  const workbook = new ExcelJS.Workbook(),
    sheet = workbook.addWorksheet("Santri");
  sheet.addRow([
    "name",
    "username",
    "temporary_password",
    "gender",
    "start_date",
    "level",
    "monthly_fee",
  ]);
  sheet.addRow([
    "Santri Excel",
    "test.excel",
    password,
    "PEREMPUAN",
    "2026-12-01",
    "Iqra 1",
    100000,
  ]);
  const headers = {
    Origin: "http://localhost:3100",
    "Content-Type":
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
  const response = await page.request.post("/api/import/santri", {
    headers,
    data: Buffer.from(await workbook.xlsx.writeBuffer()),
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  expect(
    (await (await page.request.get("/api/data/santri?q=Santri%20Excel")).json())
      .total,
  ).toBe(1);
  sheet.spliceRows(2, 0, [
    "Harus rollback",
    "test.rollback",
    password,
    "LAKI_LAKI",
    "2026-12-01",
    "Iqra 1",
    100000,
  ]);
  const duplicate = await page.request.post("/api/import/santri", {
    headers,
    data: Buffer.from(await workbook.xlsx.writeBuffer()),
  });
  expect(duplicate.status()).toBe(409);
  expect(
    (
      await (
        await page.request.get("/api/data/santri?q=Harus%20rollback")
      ).json()
    ).total,
  ).toBe(0);
});
test("mobile navigation and no viewport overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "parent");
  await page.goto("/dashboard/jadwal");
  await expect(
    page.getByRole("navigation", { name: "Navigasi cepat" }),
  ).toBeVisible();
  const quickTargets = await page.locator(".bottom-nav a").evaluateAll((links) =>
    links.map((link) => ({ width: link.getBoundingClientRect().width, height: link.getBoundingClientRect().height })),
  );
  expect(quickTargets.every(({ width, height }) => width >= 44 && height >= 44)).toBe(true);
  await page.getByRole("button", { name: "Buka menu" }).click();
  await page
    .locator(".sidebar")
    .getByRole("link", { name: "Jadwal mengaji", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Jadwal mengaji" }),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
  await page.screenshot({
    path: "test-results/mobile-jadwal.png",
    fullPage: true,
  });
});
test("weekly agenda remains scoped and works on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "parent");
  await page.goto("/dashboard/jadwal/mingguan");
  await page.getByLabel("Pilih minggu").fill(ids.mon1);
  await expect(page.locator(".week-event").first()).toBeVisible();
  const join = page.locator(".week-event-join").first();
  if (await join.count()) {
    const target = await join.boundingBox();
    expect(target && target.height >= 44).toBe(true);
  }
  expect(await page.locator(".week-day").count()).toBe(7);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
  ).toBe(false);
  await page.screenshot({
    path: "test-results/mobile-mingguan.png",
    fullPage: true,
  });
});
test("production dashboard screenshot", async ({ page }) => {
  await login(page, "admin");
  await expect(page.getByRole("heading", { name: /Operasional lembaga/ })).toBeVisible();
  await page.screenshot({ path: "test-results/dashboard.png", fullPage: true });
  await page.goto("/");
  await page.screenshot({ path: "test-results/landing.png", fullPage: true });
});
test("admin reset, forced password change, and old password invalidation", async ({
  page,
}) => {
  await login(page, "admin");
  const temporary = password + "Temp1",
    replacement = password + "Changed2";
  const account = await page.request.post("/api/data/pengguna", {
    headers: { Origin: "http://localhost:3100" },
    data: {
      name: "Akun reset uji",
      username: "test.reset",
      role: "SANTRI",
      password: temporary,
      active: true,
    },
  });
  expect(account.status()).toBe(201);
  const created = await account.json();
  const reset = await page.request.post("/api/actions/reset-password", {
    headers: { Origin: "http://localhost:3100" },
    data: { id: created.id, password: temporary, must_change_password: true },
  });
  expect(reset.ok()).toBeTruthy();
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/login");
  await page.getByLabel("Email atau Username Santri / Wali *").fill("test.reset");
  await page.getByLabel("Password *", { exact: true }).fill(temporary);
  await page.getByRole("button", { name: "Masuk ke Portal Santri →" }).click();
  await expect(page).toHaveURL(/ganti-password/);
  expect((await page.request.get("/api/data/santri")).status()).toBe(403);
  await page.getByLabel("Password saat ini").fill(temporary);
  await page.getByLabel("Password baru", { exact: true }).fill(replacement);
  await page.getByLabel("Ulangi password baru").fill(replacement);
  await page
    .getByRole("button", { name: "Ganti password & masuk kembali" })
    .click();
  await expect(page).toHaveURL(/login/);
  const old = await page.request.post("/api/auth/login", {
    headers: { Origin: "http://localhost:3100" },
    data: { identifier: "test.reset", password: temporary, remember: false },
  });
  expect(old.status()).toBe(401);
  await page.getByLabel("Email atau Username Santri / Wali *").fill("test.reset");
  await page.getByLabel("Password *", { exact: true }).fill(replacement);
  await page.getByRole("button", { name: "Masuk ke Portal Santri →" }).click();
  await expect(page).toHaveURL(/dashboard$/);
  const cookies = await page.context().cookies();
  const session = cookies.find((c) => c.name === "ngajiconnect_session");
  expect(session?.httpOnly).toBe(true);
  expect(session?.secure).toBe(true);
  expect(session?.sameSite).toBe("Lax");
});

test("weekly agenda returns to the current week without getting stuck", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 844 });
  await login(page, "parent");
  await page.goto("/dashboard/jadwal/mingguan");
  await expect(page.locator(".week-day")).toHaveCount(7);
  const current = page.getByRole("button", { name: "Minggu ini", exact: true });
  await expect(current).toBeDisabled();
  const initialWeek = await page.getByLabel("Pilih minggu").inputValue();
  await page.getByLabel("Pilih minggu").fill(initialWeek);
  await expect(page.locator(".week-day")).toHaveCount(7);
  await page.getByRole("button", { name: "Minggu berikutnya" }).click();
  await expect(page.locator(".week-day")).toHaveCount(7);
  await current.click();
  await expect(current).toBeDisabled();
  await expect(page.locator(".week-day")).toHaveCount(7);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test("emerald and gold theme engine and dark mode work consistently", async ({ page }) => {
  for (const route of ["/", "/login", "/login-pengajar"]) {
    await page.goto(route);
    const palette = await page.evaluate(() => {
      const root = document.querySelector(".portal-root") as HTMLElement | null;
      const style = getComputedStyle(root ?? document.documentElement);
      return {
        primary: style.getPropertyValue("--nc-primary").trim().toLowerCase(),
        bg: style.getPropertyValue("--nc-bg").trim().toLowerCase(),
      };
    });
    expect(palette.primary).toBe("#064e3b");
    expect(palette.bg).toBe("#faf8f5");
  }
  await page.goto("/");
  const landingContrast = await page.evaluate(() => {
    const toRgb = (cssColor: string): [number, number, number] => {
      const c = document.createElement("canvas");
      c.width = 1;
      c.height = 1;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = cssColor;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b];
    };
    const headerLogin = document.querySelector('header a[href="/login"]') as HTMLElement;
    const heroCta = document.querySelector('main a[href="/daftar"]') as HTMLElement;
    return {
      headerLoginRgb: toRgb(getComputedStyle(headerLogin).color),
      heroCtaRgb: toRgb(getComputedStyle(heroCta).color),
    };
  });
  expect(landingContrast.headerLoginRgb).toEqual([255, 255, 255]);
  expect(landingContrast.heroCtaRgb).toEqual([255, 255, 255]);

  await page.goto("/daftar");
  const daftarBannerParaRgb = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 1;
    c.height = 1;
    const ctx = c.getContext("2d")!;
    const bannerPara = document.querySelector("main .theme-primary-bg p") as HTMLElement;
    ctx.fillStyle = getComputedStyle(bannerPara).color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b];
  });
  expect(daftarBannerParaRgb[0]).toBeGreaterThanOrEqual(220);
  expect(daftarBannerParaRgb[1]).toBeGreaterThanOrEqual(220);
  expect(daftarBannerParaRgb[2]).toBeGreaterThanOrEqual(220);

  await page.emulateMedia({ colorScheme: "dark" });
  for (const route of ["/", "/daftar", "/login", "/login-pengajar", "/daftar-pengajar"]) {
    await page.goto(route);
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
  }
  await page.goto("/daftar");
  await page.getByRole("button", { name: "Ganti Mode Terang atau Gelap" }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  const darkInput = await page.evaluate(() => {
    const toRgb = (cssColor: string): [number, number, number] => {
      const c = document.createElement("canvas");
      c.width = 1;
      c.height = 1;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = cssColor;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b];
    };
    const el = document.querySelector("#pub-nama") as HTMLInputElement;
    const s = getComputedStyle(el);
    return {
      bg: toRgb(s.backgroundColor),
      fg: toRgb(s.color),
    };
  });
  expect(darkInput.bg[0]).toBeLessThan(60);
  expect(darkInput.bg[1]).toBeLessThan(60);
  expect(darkInput.bg[2]).toBeLessThan(80);
  expect(darkInput.fg[0]).toBeGreaterThan(200);
  expect(darkInput.fg[1]).toBeGreaterThan(200);
  expect(darkInput.fg[2]).toBeGreaterThan(200);

  await page.getByRole("button", { name: "Ganti Mode Terang atau Gelap" }).click();
  await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);

  await page.getByRole("button", { name: "Akses Admin" }).click();
  const adminDialog = page.getByRole("dialog", { name: "Masuk Admin" });
  await expect(adminDialog).toBeVisible();
  await expect(adminDialog).not.toContainText("Ctrl + Alt + A");
  await expect(adminDialog).not.toContainText("Akses Terbatas");
  await adminDialog.getByRole("button", { name: "Batal" }).click();
});

test("admin registers a student with login and profile in one form", async ({ page }) => {
  await login(page, "admin");
  await page.goto("/dashboard/santri?add=1");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Nama lengkap")).toBeVisible();
  await expect(dialog.getByLabel("Akun santri", { exact: true })).toHaveCount(0);
  await dialog.getByLabel("Nama lengkap").fill("Santri Pendaftaran Terpadu");
  await dialog.getByLabel("Username untuk login").fill("test.pendaftaran");
  await dialog.getByLabel("Password akun").fill(password);
  await dialog.getByLabel("Jenis kelamin").selectOption("PEREMPUAN");
  await dialog.getByLabel("Level mengaji").fill("Iqra 1");
  await dialog.getByRole("button", { name: "Daftarkan & buat akun" }).click();
  await expect(page.getByRole("heading", { name: "Santri Pendaftaran Terpadu" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Daftarkan wali baru" })).toBeVisible();
  const accounts = await (await page.request.get("/api/data/pengguna?q=test.pendaftaran")).json();
  expect(accounts.total).toBe(1);
  expect(accounts.rows[0].role).toBe("SANTRI");
  expect(accounts.rows[0].must_change_password).toBe(false);
  expect(accounts.rows[0].current_password).toBe(password);
});
test("combined registration rolls back invalid profile and denies non-admin", async ({ page }) => {
  await login(page, "admin");
  const payload = {
    account: { name: "Uji rollback", username: "test.rollback-profile", password },
    profile: { gender: "PEREMPUAN", start_date: "2026-12-01", end_date: "2026-11-01", level: "Iqra 1", monthly_fee: 100000, status: "AKTIF" },
  };
  const headers = { Origin: "http://localhost:3100" };
  const invalid = await page.request.post("/api/data/santri?register=1", { headers, data: payload });
  expect(invalid.status()).toBe(400);
  expect((await (await page.request.get("/api/data/pengguna?q=test.rollback-profile")).json()).total).toBe(0);
  await page.context().clearCookies();
  await login(page, "teacher");
  expect((await page.request.post("/api/data/santri?register=1", { headers, data: payload })).status()).toBe(403);
});

test("row actions allow safe archiving and protect student permissions", async ({ page }) => {
  await login(page, "admin");
  const created = await page.request.post("/api/data/program", { headers: { Origin: "http://localhost:3100" }, data: { name: "Program uji arsip", kind: "IQRA", active: true } });
  expect(created.status()).toBe(201);
  await page.goto("/dashboard/program");
  const row = page.getByRole("row").filter({ hasText: "Program uji arsip" });
  await expect(row.getByRole("button", { name: "Lihat detail" })).toBeVisible();
  await expect(row.getByRole("button", { name: "Edit data" })).toBeEnabled();
  await row.getByRole("button", { name: "Hapus data" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Arsipkan data?" })).toBeVisible();
  await dialog.getByRole("button", { name: "Konfirmasi" }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Tampilkan arsip" }).click();
  await expect(row.getByRole("button", { name: "Hapus data" })).toBeDisabled();
  const programs = await (await page.request.get("/api/data/program?q=Program%20uji%20arsip&archived=1")).json();
  expect(programs.rows[0].active).toBe(false);
  await page.goto("/dashboard/rapor");
  const published = page.getByRole("row").filter({ hasText: "PUBLISHED" }).first();
  await expect(published.getByRole("button", { name: "Edit data" })).toBeDisabled();
  await expect(published.getByRole("button", { name: "Hapus data" })).toBeDisabled();
  const headers = { Origin: "http://localhost:3100" };
  expect((await page.request.delete("/api/data/rapor", { headers, data: { id: ids.report } })).status()).toBe(409);
  await page.context().clearCookies();
  await login(page, "student");
  await page.goto("/dashboard/rapor");
  const own = page.getByRole("row").filter({ hasText: "PUBLISHED" }).first();
  await expect(own.getByRole("button", { name: "Lihat detail" })).toBeEnabled();
  await expect(own.getByRole("button", { name: "Hapus data" })).toBeDisabled();
  expect((await page.request.delete("/api/data/rapor", { headers, data: { id: ids.report } })).status()).toBe(403);
});

test("applicant onboarding via /api/applications to /dashboard/pendaftar and student login works end-to-end", async ({ page }) => {
  const createdApp = await page.request.post("/api/applications", {
    headers: { Origin: "http://localhost:3100" },
    data: {
      name: "Ikhsan Uji",
      whatsapp: "085236774236",
      program_interest: "TAHFIDZ",
      consent: true,
    },
  });
  expect(createdApp.status()).toBe(201);

  await login(page, "admin");
  await page.goto("/dashboard/pendaftar");
  const applicantRow = page.getByRole("row").filter({ hasText: "Ikhsan Uji" });
  await expect(applicantRow.getByRole("link", { name: "Terima & buat akun" })).toBeVisible();
  await applicantRow.getByRole("button", { name: "Edit data" }).click();
  const editDialog = page.getByRole("dialog");
  await editDialog.getByLabel("Status").selectOption("DITERIMA");
  await editDialog.getByRole("button", { name: "Simpan data" }).click();
  await expect(page.getByText("Pendaftar Ikhsan Uji disetujui (DITERIMA).")).toBeVisible();
  await page.getByRole("link", { name: "Buat akun santri sekarang" }).click();

  const createDialog = page.getByRole("dialog");
  await expect(createDialog.getByLabel("Nama lengkap")).toHaveValue("Ikhsan Uji");
  await expect(createDialog.getByLabel("Username untuk login")).toHaveValue("ikhsan.uji");
  await expect(createDialog.getByLabel("WhatsApp wali/santri")).toHaveValue("+6285236774236");
  await createDialog.getByRole("button", { name: "Buat password acak" }).click();
  const tempPassword = await createDialog.getByLabel("Password akun").inputValue();
  expect(tempPassword.length).toBeGreaterThanOrEqual(5);
  await createDialog.getByLabel("Jenis kelamin").selectOption("LAKI_LAKI");
  await createDialog.getByRole("button", { name: "Daftarkan & buat akun" }).click();

  await expect(page).toHaveURL(/\/dashboard\/santri\/[0-9a-f-]+$/);
  await expect(page.getByText("Akun santri siap digunakan — dapat dilihat & dikirim ke WhatsApp")).toBeVisible();
  const waHref = await page.getByRole("link", { name: "Kirim akun ke WhatsApp" }).getAttribute("href");
  expect(waHref).toContain("https://wa.me/6285236774236?text=");
  const decodedWa = decodeURIComponent(waHref ?? "");
  expect(decodedWa).toContain("Assalamu’alaikum Warahmatullahi Wabarakatuh");
  expect(decodedWa).toContain("ikhsan.uji");
  expect(decodedWa).toContain(tempPassword);

  await page.goto("/dashboard/pendaftar");
  const linkedRow = page.getByRole("row").filter({ hasText: "Ikhsan Uji" });
  await expect(linkedRow.getByRole("link", { name: "Lihat profil santri" })).toBeVisible();

  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Email atau Username Santri / Wali *").fill("ikhsan.uji");
  await page.getByLabel("Password *", { exact: true }).fill(tempPassword);
  await page.getByRole("button", { name: "Masuk ke Portal Santri →" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /Ahlan wa Sahlan, Ikhsan Uji/ })).toBeVisible();

  await page.goto("/dashboard/profil");
  const personalPassword = "12345";
  await page.getByLabel("Password saat ini").fill(tempPassword);
  await page.getByLabel("Password baru", { exact: true }).fill(personalPassword);
  await page.getByLabel("Ulangi password baru").fill(personalPassword);
  await page.getByRole("button", { name: "Ganti password & masuk kembali" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Email atau Username Santri / Wali *").fill("ikhsan.uji");
  await page.getByLabel("Password *", { exact: true }).fill(personalPassword);
  await page.getByRole("button", { name: "Masuk ke Portal Santri →" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /Ahlan wa Sahlan, Ikhsan Uji/ })).toBeVisible();

  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await login(page, "admin");
  const ikhsanRow = page.getByRole("row").filter({ hasText: "Ikhsan Uji" });
  await ikhsanRow.getByRole("button", { name: "Lihat password santri" }).click();
  await expect(ikhsanRow.getByText(personalPassword, { exact: true })).toBeVisible();
  await page.goto("/dashboard/santri");
  const studentRow = page.getByRole("row").filter({ hasText: "Ikhsan Uji" });
  await studentRow.getByRole("button", { name: "Lihat detail" }).click();
  const studentDetailDialog = page.getByRole("dialog");
  await studentDetailDialog.getByRole("button", { name: "Tampilkan password" }).click();
  await expect(studentDetailDialog.getByText(personalPassword, { exact: true })).toBeVisible();
});

test("sticky headers, password visibility toggles, and student detail/edit password control work", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.evaluate(() => window.scrollTo(0, 600));
  await expect.poll(async () => {
    const box = await page.locator("header").first().boundingBox();
    return box ? Math.round(box.y) : 999;
  }).toBeLessThanOrEqual(1);

  await page.goto("/login");
  const loginPw = page.getByLabel("Password *", { exact: true });
  await expect(loginPw).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Lihat password" }).click();
  await expect(loginPw).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Sembunyikan password" }).click();
  await expect(loginPw).toHaveAttribute("type", "password");

  await login(page, "admin");
  await page.goto("/dashboard/santri");
  await page.evaluate(() => window.scrollTo(0, 500));
  await expect.poll(async () => {
    const box = await page.locator(".topbar").boundingBox();
    return box ? Math.round(box.y) : 999;
  }).toBeLessThanOrEqual(1);

  const firstRow = page.getByRole("row").nth(1);
  await firstRow.getByRole("button", { name: "Edit data" }).click();
  const editDialog = page.getByRole("dialog");
  const editPw = editDialog.getByLabel("Ubah password (opsional)");
  const customShortPassword = "ngaji";
  await editPw.fill(customShortPassword);
  expect(customShortPassword.length).toBe(5);
  await editDialog.getByRole("button", { name: "Lihat password", exact: true }).click();
  await expect(editPw).toHaveAttribute("type", "text");
  await editDialog.getByRole("button", { name: "Simpan data" }).click();
  await expect(page.getByRole("link", { name: "Kirim akun ke WhatsApp" })).toBeVisible();

  await firstRow.getByRole("button", { name: "Lihat detail" }).click();
  const detailDialog = page.getByRole("dialog");
  await detailDialog.getByRole("button", { name: "Tampilkan password" }).click();
  await expect(detailDialog.getByText(customShortPassword, { exact: true })).toBeVisible();
});

test("end-to-end index2 portal workflow: auto santri registration, BSI proof, teacher invite, placement, evaluation, rapor, payroll, and theme preset", async ({ page }) => {
  test.setTimeout(120_000);
  const tinyPng = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );

  // 1. Public santri navigates from `/` to `/daftar` via Daftar Santri Sekarang
  await page.goto("/");
  await page.getByRole("link", { name: /Daftar Santri Sekarang/ }).first().click();
  await expect(page).toHaveURL(/\/daftar$/);
  await page.locator("#pub-nama").fill("Rayyan Pratama");
  await page.locator("#pub-gender").selectOption("Putra");
  await page.locator("#pub-mode").selectOption("Online");
  await page.locator("#pub-platform").selectOption("Google Meet");
  await page.locator("#pub-hp").fill("081298765432");
  await page.locator("#pub-domisili").fill("Klaten");
  await page.locator("#pub-jadwal").fill("Sore 16.00");
  await page.getByRole("button", { name: /Buat Akun Otomatis/ }).click();

  const regModal = page.getByRole("dialog");
  await expect(regModal).toBeVisible();
  await expect(regModal).toContainText("@ngajiconnect.id");
  await expect(regModal.getByRole("link", { name: /Gabung Grup WhatsApp Santri Putra/ })).toBeVisible();
  const santriCredText = await regModal.innerText();
  const emailMatch = /Email Login:\s*([^\s]+)/.exec(santriCredText);
  const santriEmail = emailMatch?.[1] ?? "";
  expect(santriEmail).toContain("@ngajiconnect.id");

  await regModal.getByRole("button", { name: /Masuk ke Dashboard Santri/ }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /Ahlan wa Sahlan, Rayyan Pratama/ })).toBeVisible();

  // 2. Santri uploads BSI payment proof
  await page.getByRole("button", { name: /Upload Bukti TF \(BSI\)/ }).first().click();
  const uploadDialog = page.getByRole("dialog");
  await uploadDialog.locator("#m-tf-pengirim").fill("Hendra Pratama");
  await uploadDialog.locator("#m-tf-file").setInputFiles({
    name: "bukti-tf.png",
    mimeType: "image/png",
    buffer: tinyPng,
  });
  await uploadDialog.getByRole("button", { name: /Kirim Bukti TF BSI/ }).click();
  await expect(uploadDialog).toBeHidden();
  await expect(page.getByText("Menunggu Verifikasi").first()).toBeVisible();

  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  // 3. Admin logs in via 🔑 modal and creates a Putra teacher invite code
  await login(page, "admin");
  await page.getByRole("navigation", {name:"Navigasi administrasi",exact:true}).getByRole("button", {name:"Pengajar",exact:true}).click();
  await page.getByRole("button", { name: "+ Buat Kode Undangan Baru" }).click();
  const invDialog = page.getByRole("dialog");
  await invDialog.getByPlaceholder("Contoh: Undangan Ustadz Tahfidz Baru").fill("Undangan E2E Putra");
  await invDialog.locator("select").selectOption("Putra");
  await invDialog.getByRole("button", { name: "Buat Kode Undangan" }).click();
  await expect(invDialog).toBeHidden();

  const invCard = page.locator("div").filter({ hasText: "Undangan E2E Putra" }).filter({ hasText: /Kode:/ }).first();
  const invText = await invCard.innerText();
  const codeMatch = /Kode:\s*([A-Z0-9-]+)/.exec(invText);
  const inviteCode = codeMatch?.[1] ?? "";
  expect(inviteCode.length).toBeGreaterThanOrEqual(4);

  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  // 4. Teacher registers via /daftar-pengajar using inviteCode
  await page.goto("/daftar-pengajar");
  await page.locator("#reg-pgj-nama").fill("Ustadz Farhan");
  await page.locator("#reg-pgj-gender").selectOption("Putra");
  await page.locator("#reg-pgj-hp").fill("081377788899");
  await page.locator("#reg-pgj-domisili").fill("Klaten");
  await page.locator("#reg-pgj-kode").fill(inviteCode);
  await page.locator("#reg-pgj-bank").fill("Bank Syariah Indonesia (BSI)");
  await page.locator("#reg-pgj-rek").fill("7123456789");
  await page.locator("#reg-pgj-an").fill("Farhan");
  await page.locator("#reg-pgj-pass").fill("12345");
  await page.getByRole("button", { name: /Buat Akun Otomatis/ }).click();

  const tModal = page.getByRole("dialog");
  await expect(tModal).toBeVisible();
  const tModalText = await tModal.innerText();
  const tEmailMatch = /Email Otomatis:\s*([^\s]+)/.exec(tModalText);
  const teacherEmail = tEmailMatch?.[1] ?? "";
  expect(teacherEmail).toContain("@ngajiconnect.id");
  await tModal.getByRole("button", { name: /Masuk Dashboard Pengajar/ }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /Ahlan wa Sahlan, Ustadz Farhan/ })).toBeVisible();

  await page.locator("#pgj-rek-input").fill("7999888777");
  await page.getByRole("button", { name: "Simpan Rekening Aktif" }).click();
  await expect(page.getByText("Aktif Terdaftar")).toBeVisible();

  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  // 5. Admin places Rayyan -> Ustadz Farhan, verifies BSI Lunas, marks Teacher Paid, and switches Theme Preset
  await login(page, "admin");
  await page.getByLabel("Pilih pengajar untuk Rayyan Pratama").selectOption({ label: "Ustadz Farhan" });
  const rayyanAdminRow = page.getByRole("row").filter({ hasText: "Rayyan Pratama" });
  await expect(rayyanAdminRow).toContainText("meet.google.com");

  await page.getByRole("navigation", {name:"Navigasi administrasi",exact:true}).getByRole("button", {name:"Keuangan",exact:true}).click();
  const bsiRow = page.getByRole("row").filter({ hasText: "Rayyan Pratama" });
  await bsiRow.getByRole("button", { name: "✓ Lunas" }).click();
  await expect(bsiRow).toContainText("Lunas");

  await page.getByRole("button", { name: "Gaji Pengajar", exact: true }).click();
  const salaryRow = page.getByRole("row").filter({ hasText: "Ustadz Farhan" });
  await salaryRow.getByRole("button", { name: /Bayar Gaji Sekarang/ }).click();
  const payDialog = page.getByRole("dialog");
  await payDialog.getByRole("button", { name: "Simpan pembayaran gaji" }).click();
  await expect(payDialog).toBeHidden();
  await expect(salaryRow).toContainText("Sudah Digaji");

  await page.getByRole("button", { name: "Tema & Logo", exact: true }).click();
  await page.getByRole("button", { name: /Royal Midnight & Sapphire/ }).click();
  await expect.poll(() =>
    page.evaluate(() =>
      getComputedStyle(document.querySelector(".portal-root")!).getPropertyValue("--nc-primary").trim().toLowerCase(),
    ),
  ).toBe("#1e2952");
  await page.getByRole("button", { name: /Emerald & Gold Klasik/ }).click();
  await expect.poll(() =>
    page.evaluate(() =>
      getComputedStyle(document.querySelector(".portal-root")!).getPropertyValue("--nc-primary").trim().toLowerCase(),
    ),
  ).toBe("#064e3b");

  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  // 6. Teacher logs in, records Pemetaan Awal and Evaluasi Pertemuan (92, 90, 94)
  await page.goto("/login-pengajar");
  await page.getByLabel("Email atau Username Pengajar *").fill(teacherEmail);
  await page.getByLabel("Password Pengajar *", { exact: true }).fill("12345");
  await page.getByRole("button", { name: "Verifikasi & Masuk Ruang Mengajar →" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Rayyan Pratama" })).toBeVisible();

  await page.getByRole("button", { name: "Pemetaan Awal" }).first().click();
  const mapDialog = page.getByRole("dialog");
  await mapDialog.locator("#m-peta-capaian").fill("Iqra 3 Halaman 10");
  await mapDialog.locator("#m-peta-skor").fill("72");
  await mapDialog.getByRole("button", { name: "Simpan Pemetaan Awal" }).click();
  await expect(mapDialog).toBeHidden();

  await page.getByRole("button", { name: "+ Evaluasi Pertemuan" }).first().click();
  const evalDialog = page.getByRole("dialog");
  await evalDialog.locator("#m-rkp-materi").fill("Makhraj & Mad Thabi'i");
  await evalDialog.locator("#m-rkp-ind0").fill("92");
  await evalDialog.locator("#m-rkp-ind1").fill("90");
  await evalDialog.locator("#m-rkp-ind2").fill("94");
  await evalDialog.locator("#m-rkp-catatan").fill("Bacaan sangat bagus, pertahankan.");
  await evalDialog.getByRole("button", { name: /Simpan & Hitung Nilai Akhir/ }).click();
  await expect(evalDialog).toBeHidden();
  await expect(page.getByText("92/100").first()).toBeVisible();

  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  // 7. Santri logs back in and sees Nilai Akhir 92/100, Mumtaz, Lunas, and active Meet link
  const santriPwMatch = /Password:\s*([^\s]+)/.exec(santriCredText);
  const santriPw = santriPwMatch?.[1] ?? "";
  expect(santriPw.length).toBeGreaterThanOrEqual(5);

  await page.goto("/login");
  await page.getByLabel("Email atau Username Santri / Wali *").fill(santriEmail);
  await page.getByLabel("Password *", { exact: true }).fill(santriPw);
  await page.getByRole("button", { name: "Masuk ke Portal Santri →" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("92/100").first()).toBeVisible();
  await expect(page.getByText(/Mumtaz/).first()).toBeVisible();
  await expect(page.getByText("Lunas").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Masuk Kelas/ })).toBeVisible();
});
