import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import {
  occurrences,
  invoiceState,
  normalizePhone,
  safeCell,
  jakartaDate,
  meetingSchema,
  dateSchema,
  parseDate,
} from "../../src/lib/domain";
import { verifyWebhook } from "../../src/services/notifications";
import { encryptPassword, decryptPassword } from "../../src/lib/auth";
import { buildAccountShareMessage } from "../../src/lib/welcome-draft";
import {
  buildAutoIdentity,
  buildGroupBsiReminderMessage,
  buildPersonalBsiReminderMessage,
  computeAutomatedEvaluation,
  generateAutoPassword,
  getPredikatFromScore,
  toDbGender,
  toUiGender,
} from "../../src/lib/portal";
describe("kalender aktual dan WIB", () => {
  it("menormalkan timestamp PostgreSQL menjadi waktu ISO", () => {
    expect(parseDate("2026-12-14 14:00:00+07").toISOString()).toBe(
      "2026-12-14T07:00:00.000Z",
    );
    expect(parseDate("2026-12-14").toISOString()).toBe(
      "2026-12-14T00:00:00.000Z",
    );
  });
  it("menghasilkan kelima Senin November 2026", () => {
    const rows = occurrences("2026-11-01", "2026-11-30", [1], "16:00", 30);
    expect(rows).toHaveLength(5);
    expect(rows[0].startsAt.toISOString()).toBe("2026-11-02T09:00:00.000Z");
  });
  it("melewati hari libur", () =>
    expect(
      occurrences("2026-11-01", "2026-11-30", [1], "16:00", 30, ["2026-11-02"]),
    ).toHaveLength(4));
  it("membatasi periode dan tidak menggandakan hari", () => {
    expect(() =>
      occurrences("2026-01-01", "2028-01-01", [1], "16:00", 30),
    ).toThrow();
    expect(
      occurrences("2026-11-02", "2026-11-02", [1, 1], "16:00", 30),
    ).toHaveLength(1);
  });
  it("menggunakan tanggal Jakarta pada batas UTC", () =>
    expect(jakartaDate(new Date("2026-11-30T18:00:00Z"))).toBe("2026-12-01"));
  it("menolak tanggal mustahil", () =>
    expect(dateSchema.safeParse("2026-02-30").success).toBe(false));
});
describe("keuangan integer", () => {
  it.each([
    [100000, 0, 0, "BELUM_BAYAR"],
    [100000, 0, 30000, "SEBAGIAN"],
    [100000, 10000, 90000, "LUNAS"],
    [100000, 100000, 0, "DIBEBASKAN"],
  ])("status %i %i %i", (amount, discount, paid, status) =>
    expect(
      invoiceState(
        Number(amount),
        Number(discount),
        Number(paid),
        "2026-12-10",
        "2026-12-01",
      ),
    ).toBe(status),
  );
  it("menandai tunggakan parsial", () =>
    expect(invoiceState(100000, 0, 50000, "2026-11-10", "2026-11-11")).toBe(
      "JATUH_TEMPO",
    ));
  it("menolak lebih bayar", () =>
    expect(() => invoiceState(100000, 0, 100001, "2026-12-01")).toThrow());
});
describe("validasi dan export", () => {
  it("normalisasi E.164", () => {
    expect(normalizePhone("0812-3456-7890")).toBe("+6281234567890");
    expect(() => normalizePhone("abc")).toThrow();
  });
  it.each(['=HYPERLINK("x")', " +cmd", "@SUM(A1)", "\tformula", "-1"])(
    "melindungi formula %s",
    (v) => expect(safeCell(v)).toBe("'" + v),
  );
  it("menerima teks biasa", () => expect(safeCell("Ahmad")).toBe("Ahmad"));
  it("memvalidasi host meeting dengan batas domain", () => {
    expect(
      meetingSchema.safeParse("https://meet.google.com/abc-defg-hij").success,
    ).toBe(true);
    expect(meetingSchema.safeParse("https://zoom.us.evil.test/x").success).toBe(
      false,
    );
    expect(meetingSchema.safeParse("javascript:alert(1)").success).toBe(false);
  });
  it("memverifikasi signature raw body dan menolak replay yang dimodifikasi", () => {
    const raw = '{"entry":[]}',
      secret = "test-secret",
      sig = "sha256=" + createHmac("sha256", secret).update(raw).digest("hex");
    expect(verifyWebhook(raw, sig, secret)).toBe(true);
    expect(verifyWebhook(raw + " ", sig, secret)).toBe(false);
    expect(verifyWebhook(raw, "sha256=bad", secret)).toBe(false);
  });
  it("mengenkripsi dan mendekripsi password aktif serta merangkai pesan WA Islami", () => {
    process.env.AUTH_SECRET = "0123456789abcdef0123456789abcdef";
    const cipher = encryptPassword("12345");
    expect(cipher.startsWith("v1:")).toBe(true);
    expect(cipher).not.toContain("12345");
    expect(decryptPassword(cipher)).toBe("12345");
    expect(decryptPassword("tampered")).toBeNull();
    const wa = buildAccountShareMessage({
      name: "Okeey",
      roleLabel: "Santri",
      username: "okeey",
      password: "12345",
      loginUrl: "https://ngajiconnect.vercel.app/login",
    });
    expect(wa).toContain("Assalamu’alaikum Warahmatullahi Wabarakatuh");
    expect(wa).toContain("okeey");
    expect(wa).toContain("12345");
    expect(wa).toContain("Wassalamu’alaikum Warahmatullahi Wabarakatuh");
  });
  it("menghitung rapor otomatis 3 indikator, predikat, identitas otomatis, gender, dan WA BSI", () => {
    expect(getPredikatFromScore(94).label).toContain("Mumtaz");
    expect(getPredikatFromScore(84).label).toContain("Jayyid Jiddan");
    expect(getPredikatFromScore(74).label).toContain("Jayyid");
    expect(getPredikatFromScore(60).label).toContain("Maqbul");

    const autoEval = computeAutomatedEvaluation({
      sessions: [
        {
          id: "1",
          studentId: "s1",
          teacherId: "t1",
          sessionDate: "2026-12-03",
          material: "An-Naba 1-20",
          attendance: "Hadir",
          indicatorScores: [85, 84, 88],
          averageScore: 86,
          notes: "Bagus",
        },
        {
          id: "2",
          studentId: "s1",
          teacherId: "t1",
          sessionDate: "2026-12-10",
          material: "An-Naba 21-40",
          attendance: "Hadir",
          indicatorScores: [95, 92, 96],
          averageScore: 94,
          notes: "Mumtaz",
        },
      ],
      initialAchievement: "Juz 30",
      initialScore: 72,
      indicators: ["Setoran", "Tajwid", "Target"],
    });
    expect(autoEval.hasSessions).toBe(true);
    expect(autoEval.totalSesi).toBe(2);
    expect(autoEval.totalHadir).toBe(2);
    expect(autoEval.rataIndikator).toEqual([90, 88, 92]);
    expect(autoEval.skorAkhir).toBe(90);
    expect(autoEval.predikat.label).toContain("Mumtaz");

    const id1 = buildAutoIdentity("Muhammad Rayyan", "ngajiconnect.id", [
      "muhammad.rayyan",
    ]);
    expect(id1.username).toBe("muhammad.rayyan2");
    expect(id1.email).toBe("muhammad.rayyan2@ngajiconnect.id");
    expect(generateAutoPassword("Rayyan").length).toBeGreaterThanOrEqual(5);

    expect(toDbGender("Putra")).toBe("LAKI_LAKI");
    expect(toDbGender("Putri")).toBe("PEREMPUAN");
    expect(toUiGender("LAKI_LAKI")).toBe("Putra");
    expect(toUiGender("PEREMPUAN")).toBe("Putri");

    const bsi = {
      bankName: "Bank Syariah Indonesia (BSI)",
      bankCode: "451",
      accountNumber: "7189452018",
      accountHolder: "Yayasan Ngaji Connect Indonesia",
    };
    const pMsg = buildPersonalBsiReminderMessage({
      brandName: "Ngaji Connect",
      studentName: "Ahmad",
      programName: "Tahfidz Qur’an",
      mode: "Online",
      periodLabel: "Desember 2026",
      amount: 200000,
      statusLabel: "Belum Bayar",
      bsi,
    });
    expect(pMsg).toContain("7189452018");
    const gMsg = buildGroupBsiReminderMessage({
      brandName: "Ngaji Connect",
      genderLabel: "Putra",
      periodLabel: "Desember 2026",
      unpaidItems: [{ studentName: "Ahmad", amount: 200000, statusLabel: "Belum Bayar" }],
      bsi,
    });
    expect(gMsg).toContain("Grup Santri Putra");
  });
});
