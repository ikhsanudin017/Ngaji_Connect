import { test, expect, type Page } from "@playwright/test";
import ExcelJS from "exceljs";
const password = process.env.E2E_PASSWORD!;
const ids = JSON.parse(process.env.E2E_IDS ?? "{}");
async function login(page: Page, user: string) {
  await page.goto("/login");
  await page.getByLabel("Username atau email").fill(`test.${user}`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Masuk ke aplikasi" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /Assalamu/ })).toBeVisible();
}
test("public landing, login and PWA assets", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Mulai mengaji. Sesuai tahap Anda.",
  );
  await expect(page.locator(".arabic-verse")).toHaveText("وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا");
  await expect(page.getByText("QS. Al-Muzzammil: 4")).toBeVisible();
  await expect(page.getByRole("link", { name: "Hubungi pengelola" })).toHaveAttribute("href", "https://wa.me/6285236774235");
  await page.goto("/daftar");
  await expect(
    page.getByRole("heading", { name: "Ingin mulai mengaji?" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Kirim pendaftaran" }),
  ).toBeVisible();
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
  expect((await request.get("/api/cron/daily")).status()).toBe(401);
});
test("public registration remains usable on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/daftar");
  await expect(
    page.getByRole("heading", { name: "Ingin mulai mengaji?" }),
  ).toBeVisible();
  await expect(page.getByLabel("Nama calon santri")).toBeVisible();
  await expect(page.getByRole("button", { name: "Kirim pendaftaran" })).toBeVisible();
  const controls = page.locator(".application-form-grid input:not([type=checkbox]), .application-form-grid select, .application-form-grid textarea");
  for (const control of await controls.all()) {
    const fontSize = await control.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(fontSize).toBeGreaterThanOrEqual(16);
  }
  const submit = await page.getByRole("button", { name: "Kirim pendaftaran" }).boundingBox();
  const form = await page.locator(".application-form").boundingBox();
  expect(submit && form && Math.abs(submit.width - form.width) < 1).toBe(true);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true);
});
test("public header and footer remain compact on Android widths", async ({ page }) => {
  for (const width of [320, 390, 617, 767]) {
    await page.setViewportSize({ width, height: 844 });
    for (const route of ["/", "/daftar"]) {
      await page.goto(route);
      const header = page.locator(route === "/" ? ".landing-nav" : ".registration-nav");
      const logo = await header.locator(".landing-logo-link").boundingBox();
      const login = await header.getByRole("link", { name: "Masuk" }).boundingBox();
      const headerBox = await header.boundingBox();
      const footerBox = await page.locator(".landing-footer").boundingBox();
      expect(headerBox && headerBox.width >= width - 1 && headerBox.height <= 84).toBe(true);
      expect(logo && login && logo.x + logo.width + 8 <= login.x).toBe(true);
      expect(footerBox && footerBox.height <= 116).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
});
for (const user of ["admin", "teacher", "student", "parent", "finance"])
  test(`login and logout ${user}`, async ({ page }) => {
    await login(page, user);
    await page.getByRole("button", { name: "Keluar", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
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
  await expect(page).toHaveURL(/\/login$/);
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
  await page.getByLabel("Dari tanggal").fill("2026-12-07");
  await page.getByLabel("Sampai tanggal").fill("2026-12-07");
  const row = page.getByRole("row").filter({ hasText: "13.00" }).first();
  await row.getByRole("button", { name: "Ubah pola", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Jam mulai (WIB)")).toHaveValue("13:00");
  await dialog.getByLabel("Tanggal mulai").fill("2026-12-14");
  await dialog.getByLabel("Jam mulai (WIB)").fill("14:00");
  await dialog.getByRole("button", { name: "Simpan data" }).click();
  await expect(dialog).toBeHidden();
  const data = await (
    await page.request.get("/api/data/jadwal?from=2026-12-14&to=2026-12-14")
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
  await page.getByLabel("Pilih minggu").fill("2026-12-07");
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
  await expect(page.getByText("Santri aktif", { exact: true })).toBeVisible();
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
  await page.getByLabel("Username atau email").fill("test.reset");
  await page.getByLabel("Password", { exact: true }).fill(temporary);
  await page.getByRole("button", { name: "Masuk ke aplikasi" }).click();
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
  await page.getByLabel("Username atau email").fill("test.reset");
  await page.getByLabel("Password", { exact: true }).fill(replacement);
  await page.getByRole("button", { name: "Masuk ke aplikasi" }).click();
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

test("brand blue and white surfaces remain consistent", async ({ page }) => {
  for (const route of ["/", "/login"]) {
    await page.goto(route);
    const palette = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return {
        brand: style.getPropertyValue("--brand").trim().toLowerCase(),
        surface: style.getPropertyValue("--surface").trim().toLowerCase(),
      };
    });
    expect(palette.brand).toBe("#1e90ff");
    expect(["#fff", "#ffffff"]).toContain(palette.surface);
  }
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

test("applicant onboarding from /daftar to student login works end-to-end", async ({ page }) => {
  await page.goto("/daftar");
  await page.getByLabel("Nama calon santri").fill("Ikhsan Uji");
  await page.getByLabel("WhatsApp").fill("085236774236");
  await page.getByLabel("Program yang diminati").selectOption("TAHFIDZ");
  await page.getByLabel(/Saya setuju dihubungi/).check();
  await page.getByRole("button", { name: "Kirim pendaftaran" }).click();
  await expect(page.getByRole("status")).toContainText("mengirimkan username, password akun");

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
  await page.getByLabel("Username atau email").fill("ikhsan.uji");
  await page.getByLabel("Password", { exact: true }).fill(tempPassword);
  await page.getByRole("button", { name: "Masuk ke aplikasi" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /Assalamu’alaikum, Ikhsan/ })).toBeVisible();

  await page.goto("/dashboard/profil");
  const personalPassword = "12345";
  await page.getByLabel("Password saat ini").fill(tempPassword);
  await page.getByLabel("Password baru", { exact: true }).fill(personalPassword);
  await page.getByLabel("Ulangi password baru").fill(personalPassword);
  await page.getByRole("button", { name: "Ganti password & masuk kembali" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Username atau email").fill("ikhsan.uji");
  await page.getByLabel("Password", { exact: true }).fill(personalPassword);
  await page.getByRole("button", { name: "Masuk ke aplikasi" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /Assalamu’alaikum, Ikhsan/ })).toBeVisible();

  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await login(page, "admin");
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
    const box = await page.locator(".sticky-nav-bar").boundingBox();
    return box ? Math.round(box.y) : 999;
  }).toBeLessThanOrEqual(1);

  await page.goto("/login");
  const loginPw = page.getByLabel("Password", { exact: true });
  await expect(loginPw).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Lihat password" }).click();
  await expect(loginPw).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Sembunyikan password" }).click();
  await expect(loginPw).toHaveAttribute("type", "password");

  await login(page, "admin");
  await page.evaluate(() => window.scrollTo(0, 500));
  await expect.poll(async () => {
    const box = await page.locator(".topbar").boundingBox();
    return box ? Math.round(box.y) : 999;
  }).toBeLessThanOrEqual(1);

  await page.goto("/dashboard/santri");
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
