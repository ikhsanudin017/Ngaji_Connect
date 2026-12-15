import { jakartaDate, money } from "./domain";

export type ThemeId =
  | "emerald_gold"
  | "sandstone_olive"
  | "royal_sapphire"
  | "minimalist_sage";

export type ThemePreset = {
  id: ThemeId;
  name: string;
  desc: string;
  primary: string;
  primary2: string;
  accent: string;
  accentBright: string;
  bg: string;
  softBadge: string;
  softText: string;
  patternStroke: string;
  glow1: string;
  glow2: string;
  cardRadius: string;
};

export const THEME_PRESETS: Record<ThemeId, ThemePreset> = {
  emerald_gold: {
    id: "emerald_gold",
    name: "Emerald & Gold Klasik",
    desc: "Hijau zamrud mendalam berpadu aksen emas hangat dan nuansa kaligrafi klasik.",
    primary: "#064E3B",
    primary2: "#0F766E",
    accent: "#D97706",
    accentBright: "#F59E0B",
    bg: "#FAF8F5",
    softBadge: "#ECFDF5",
    softText: "#064E3B",
    patternStroke: "rgba(6, 78, 59, 0.07)",
    glow1: "rgba(245, 158, 11, 0.16)",
    glow2: "rgba(6, 78, 59, 0.12)",
    cardRadius: "1.5rem",
  },
  sandstone_olive: {
    id: "sandstone_olive",
    name: "Sandstone & Olive Warm",
    desc: "Hangat alami batu pasir, hijau zaitun lembut, dan aksen terakota/amber menenangkan.",
    primary: "#3F4E2B",
    primary2: "#5A6B3C",
    accent: "#C25934",
    accentBright: "#E07A5F",
    bg: "#FBF7F0",
    softBadge: "#F2F5EC",
    softText: "#3F4E2B",
    patternStroke: "rgba(63, 78, 43, 0.08)",
    glow1: "rgba(194, 89, 52, 0.14)",
    glow2: "rgba(63, 78, 43, 0.12)",
    cardRadius: "1.75rem",
  },
  royal_sapphire: {
    id: "royal_sapphire",
    name: "Royal Midnight & Sapphire",
    desc: "Biru safir & malam elegan dengan sentuhan emas cerah untuk tampilan modern berwibawa.",
    primary: "#1E2952",
    primary2: "#1D4ED8",
    accent: "#D97706",
    accentBright: "#FBBF24",
    bg: "#F6F8FC",
    softBadge: "#EFF6FF",
    softText: "#1E3A8A",
    patternStroke: "rgba(30, 41, 82, 0.07)",
    glow1: "rgba(29, 78, 216, 0.14)",
    glow2: "rgba(217, 119, 6, 0.13)",
    cardRadius: "1.25rem",
  },
  minimalist_sage: {
    id: "minimalist_sage",
    name: "Modern Minimalist Sage",
    desc: "Bersih, terang, dan arsitektural dengan palet sage botani serta aksen pinus segar.",
    primary: "#1B4332",
    primary2: "#2D6A4F",
    accent: "#B45309",
    accentBright: "#D97706",
    bg: "#F7FAF8",
    softBadge: "#E8F3EE",
    softText: "#1B4332",
    patternStroke: "rgba(27, 67, 50, 0.06)",
    glow1: "rgba(45, 106, 79, 0.13)",
    glow2: "rgba(180, 83, 9, 0.10)",
    cardRadius: "1rem",
  },
};

export type LogoPresetId =
  | "nun_emerald"
  | "qalam_quran"
  | "iqra_alif"
  | "crescent_star"
  | "monogram_nc";

export type LogoConfig = {
  mode: "preset" | "custom";
  presetId: string;
  customDataUrl: string;
  customName: string;
  showLogo: boolean;
};

export const DEFAULT_LOGO_CONFIG: LogoConfig = {
  mode: "preset",
  presetId: "nun_emerald",
  customDataUrl: "",
  customName: "",
  showLogo: true,
};

export const LOGO_PRESETS: Record<
  LogoPresetId,
  { id: LogoPresetId; label: string; glyph: string; isArabic: boolean }
> = {
  nun_emerald: {
    id: "nun_emerald",
    label: "Kaligrafi Nun (ن)",
    glyph: "ن",
    isArabic: true,
  },
  qalam_quran: {
    id: "qalam_quran",
    label: "Simbol Tilawah (۞)",
    glyph: "۞",
    isArabic: true,
  },
  iqra_alif: {
    id: "iqra_alif",
    label: "Huruf Alif & Bintang (ال)",
    glyph: "ال",
    isArabic: true,
  },
  crescent_star: {
    id: "crescent_star",
    label: "Hilal & Cahaya (☪)",
    glyph: "☪",
    isArabic: true,
  },
  monogram_nc: {
    id: "monogram_nc",
    label: "Monogram Inisial",
    glyph: "NC",
    isArabic: false,
  },
};

export type WaGroupsConfig = {
  santriPutra: string;
  santriPutri: string;
  pengajarPutra: string;
  pengajarPutri: string;
};

export const DEFAULT_WA_GROUPS: WaGroupsConfig = {
  santriPutra: "https://chat.whatsapp.com/NgajiConnectSantriPutra2026",
  santriPutri: "https://chat.whatsapp.com/NgajiConnectSantriPutri2026",
  pengajarPutra: "https://chat.whatsapp.com/NgajiConnectPengajarPutra2026",
  pengajarPutri: "https://chat.whatsapp.com/NgajiConnectPengajarPutri2026",
};

export const DEFAULT_PORTAL_PROGRAMS = [
  {
    name: "Ngaji Iqra’",
    kind: "IQRA",
    monthlyFee: 150000,
    sortOrder: 1,
    description:
      "Pengenalan huruf hijaiyah, harakat, tanda baca, dan kelancaran membaca dasar bertahap untuk anak maupun dewasa.",
    indicators: [
      "Pengenalan Huruf & Harakat",
      "Kelancaran Membaca Sambung",
      "Ketepatan Panjang Pendek (Mad Dasar)",
    ],
  },
  {
    name: "Tahsin Qur’an",
    kind: "TAHSIN",
    monthlyFee: 175000,
    sortOrder: 2,
    description:
      "Perbaikan makharijul huruf, sifatul huruf, hukum tajwid, gharib, dan kelancaran tilawah Al-Qur’an.",
    indicators: [
      "Makharijul Huruf & Sifatul Huruf",
      "Hukum Tajwid & Gharib",
      "Kelancaran & Irama Tartil",
    ],
  },
  {
    name: "Tahfidz Qur’an",
    kind: "TAHFIDZ",
    monthlyFee: 200000,
    sortOrder: 3,
    description:
      "Program hafalan terarah dengan target realistis, setoran rutin (ziyadah), dan penguatan kualitas hafalan.",
    indicators: [
      "Kelancaran Setoran Baru (Ziyadah)",
      "Ketepatan Tajwid & Makhraj Hafalan",
      "Target & Konsistensi Ayat/Halaman",
    ],
  },
  {
    name: "Teman Muraja’ah",
    kind: "MURAJAAH",
    monthlyFee: 150000,
    sortOrder: 4,
    description:
      "Pendampingan simak & mengulang hafalan lama agar tetap kokoh (mutqin) di sela aktivitas belajar/bekerja.",
    indicators: [
      "Kekuatan Ingatan Hafalan Lama (Mutqin)",
      "Ketepatan Sambung Ayat",
      "Konsistensi Target Muraja’ah",
    ],
  },
];

export type PortalProgram = {
  id: string;
  name: string;
  kind: string;
  description: string;
  monthlyFee: number;
  indicators: string[];
  sortOrder: number;
};

export type PortalBsiInfo = {
  id?: string;
  bankName: string;
  bankCode: string;
  accountNumber: string;
  accountHolder: string;
};

export type PortalOrgSettings = {
  name: string;
  tagline: string;
  whatsapp: string;
  themeId: ThemeId;
  logoConfig: LogoConfig;
  areaOffline: string;
  honorPerSantriBulan: number;
  reminderDayStart: number;
  waGroups: WaGroupsConfig;
};

export type PublicPortalData = {
  settings: PortalOrgSettings;
  bsi: PortalBsiInfo;
  programs: PortalProgram[];
  configured: boolean;
};

export type UiGender = "Putra" | "Putri";

export function toDbGender(value: string | null | undefined): "LAKI_LAKI" | "PEREMPUAN" {
  const normalized = String(value ?? "").trim().toUpperCase();
  if (normalized === "PUTRI" || normalized === "PEREMPUAN") return "PEREMPUAN";
  return "LAKI_LAKI";
}

export function toUiGender(value: string | null | undefined): UiGender {
  const normalized = String(value ?? "").trim().toUpperCase();
  if (normalized === "PUTRI" || normalized === "PEREMPUAN") return "Putri";
  return "Putra";
}

export function getThemePreset(themeId: string | null | undefined): ThemePreset {
  if (themeId && Object.hasOwn(THEME_PRESETS, themeId)) {
    return THEME_PRESETS[themeId as ThemeId];
  }
  return THEME_PRESETS.emerald_gold;
}

export function getThemeCssVariables(themeId: string | null | undefined) {
  const preset = getThemePreset(themeId);
  return {
    "--nc-primary": preset.primary,
    "--nc-primary-2": preset.primary2,
    "--nc-accent": preset.accent,
    "--nc-accent-bright": preset.accentBright,
    "--nc-bg": preset.bg,
    "--nc-soft-badge": preset.softBadge,
    "--nc-soft-text": preset.softText,
    "--nc-pattern-stroke": preset.patternStroke,
    "--nc-glow-1": preset.glow1,
    "--nc-glow-2": preset.glow2,
    "--nc-card-radius": preset.cardRadius,
  } as Record<string, string>;
}

export function getBrandDomainSlug(brandName: string | null | undefined) {
  const cleaned = String(brandName || "ngajiconnect")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return `${cleaned || "ngajiconnect"}.id`;
}

export function buildAutoIdentity(
  fullName: string,
  domainSlug: string,
  takenValues: Iterable<string> = [],
) {
  const taken = new Set(Array.from(takenValues, (v) => v.toLowerCase()));
  const cleanParts = String(fullName || "peserta")
    .toLowerCase()
    .replace(/ustadzah|ustadz|s\.pd|s\.ag|lc|m\.pd|dr\.|hj\.|h\./gi, "")
    .replace(/[^a-z\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const rawBase = cleanParts.slice(0, 2).join(".") || "santri";
  const baseUser = rawBase.length >= 3 ? rawBase.slice(0, 44) : `${rawBase}01`;

  let username = baseUser;
  let email = `${username}@${domainSlug}`;
  let counter = 2;
  while (taken.has(username.toLowerCase()) || taken.has(email.toLowerCase())) {
    username = `${baseUser.slice(0, 42)}${counter}`;
    email = `${username}@${domainSlug}`;
    counter++;
  }
  return { username, email };
}

export function generateAutoPassword(fullName: string) {
  const cleanFirst =
    String(fullName || "ngaji")
      .toLowerCase()
      .replace(/[^a-z]/g, "")
      .slice(0, 5) || "ngaji";
  const padded = cleanFirst.length >= 3 ? cleanFirst : cleanFirst.padEnd(3, "q");
  const randNum = Math.floor(100 + Math.random() * 900);
  return `${padded.charAt(0).toUpperCase() + padded.slice(1)}#${randNum}`;
}

export function normalizeWaDigits(phone: string | null | undefined) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

export function generateOnlineClassLink(
  platform: string,
  studentName: string,
  phone?: string | null,
  adminWa?: string | null,
) {
  const slug =
    String(studentName || "santri")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 10) || "kelas";
  const randCode = Math.floor(1000 + Math.random() * 9000);
  if (platform === "Zoom" || platform === "Zoom Meeting") {
    return `https://zoom.us/j/892${randCode}410?pwd=ngaji${slug}`;
  }
  if (platform === "WhatsApp Video Call") {
    const cleanPhone = normalizeWaDigits(phone) || normalizeWaDigits(adminWa) || "6285236774235";
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
      "Assalamu’alaikum Warahmatullahi Wabarakatuh, siap memulai sesi ngaji privat NgajiConnect.",
    )}`;
  }
  const letters = slug.replace(/[^a-z]/g, "").padEnd(4, "q").slice(0, 4);
  return `https://meet.google.com/ngj-${letters}-${randCode}`;
}

export function getPredikatFromScore(score: number) {
  const s = Number(score) || 0;
  if (s >= 90) {
    return {
      label: "Mumtaz (Sangat Baik)",
      badgeClass:
        "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800",
    };
  }
  if (s >= 80) {
    return {
      label: "Jayyid Jiddan (Baik Sekali)",
      badgeClass:
        "bg-teal-100 text-teal-900 border-teal-300 dark:bg-teal-950 dark:text-teal-300 dark:border-teal-800",
    };
  }
  if (s >= 70) {
    return {
      label: "Jayyid (Baik)",
      badgeClass:
        "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800",
    };
  }
  return {
    label: "Maqbul (Perlu Pendampingan)",
    badgeClass:
      "bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-800",
  };
}

export type SessionEvaluationItem = {
  id: string;
  studentId: string;
  teacherId: string;
  sessionDate: string;
  material: string;
  attendance: string;
  indicatorScores: number[];
  averageScore: number;
  notes: string;
};

export function computeAutomatedEvaluation({
  sessions,
  initialAchievement,
  initialScore,
  indicators,
}: {
  sessions: SessionEvaluationItem[];
  initialAchievement?: string | null;
  initialScore?: number | null;
  indicators: string[];
}) {
  const safeIndicators =
    indicators.length >= 3
      ? indicators.slice(0, 3)
      : [
          "Pemahaman Materi & Bacaan",
          "Tajwid & Makharijul Huruf",
          "Kelancaran & Konsistensi",
        ];
  const totalSesi = sessions.length;
  const totalHadir = sessions.filter((r) => r.attendance === "Hadir").length;

  if (totalSesi === 0) {
    return {
      hasSessions: false,
      totalSesi: 0,
      totalHadir: 0,
      rataIndikator: [0, 0, 0] as [number, number, number],
      skorAkhir: 0,
      predikat: getPredikatFromScore(0),
      materiTerakhir: "Belum ada catatan pertemuan",
      catatanTerakhir: "Menunggu pengajar mengisi evaluasi pertemuan pertama.",
      pemetaanAwal:
        initialAchievement || initialScore !== null && initialScore !== undefined
          ? {
              capaianAwal: initialAchievement ?? "",
              skorAwal: Number(initialScore ?? 0),
            }
          : null,
      indikatorLabels: safeIndicators,
    };
  }

  let sum0 = 0;
  let sum1 = 0;
  let sum2 = 0;
  let sumTotal = 0;
  for (const s of sessions) {
    const inds = s.indicatorScores?.length >= 3
      ? s.indicatorScores
      : [s.averageScore || 80, s.averageScore || 80, s.averageScore || 80];
    const v0 = Number(inds[0] || 0);
    const v1 = Number(inds[1] || 0);
    const v2 = Number(inds[2] || 0);
    sum0 += v0;
    sum1 += v1;
    sum2 += v2;
    sumTotal += Math.round((v0 + v1 + v2) / 3);
  }
  const sorted = [...sessions].sort((a, b) =>
    (b.sessionDate || "").localeCompare(a.sessionDate || ""),
  );
  const latest = sorted[0];
  const skorAkhir = Math.round(sumTotal / totalSesi);

  return {
    hasSessions: true,
    totalSesi,
    totalHadir,
    rataIndikator: [
      Math.round(sum0 / totalSesi),
      Math.round(sum1 / totalSesi),
      Math.round(sum2 / totalSesi),
    ] as [number, number, number],
    skorAkhir,
    predikat: getPredikatFromScore(skorAkhir),
    materiTerakhir: latest.material,
    catatanTerakhir: latest.notes,
    pemetaanAwal:
      initialAchievement || (initialScore !== null && initialScore !== undefined)
        ? {
            capaianAwal: initialAchievement ?? "",
            skorAwal: Number(initialScore ?? 0),
          }
        : null,
    indikatorLabels: safeIndicators,
  };
}

export function currentJakartaPeriod() {
  return jakartaDate().slice(0, 7);
}

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export function formatPeriodLabel(period: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(period);
  if (!m) return period;
  const idx = Number(m[2]) - 1;
  return `${MONTH_NAMES_ID[idx] ?? m[2]} ${m[1]}`;
}

export function mapInvoiceStatusLabel(
  dbStatus: string | null | undefined,
  uiStatus?: string | null,
) {
  if (uiStatus === "MENUNGGU_VERIFIKASI") return "Menunggu Verifikasi";
  if (uiStatus === "DITOLAK") return "Ditolak / Upload Ulang";
  if (uiStatus === "LUNAS" || dbStatus === "LUNAS" || dbStatus === "DIBEBASKAN")
    return "Lunas";
  if (dbStatus === "SEBAGIAN") return "Sebagian";
  return "Belum Bayar";
}

export function buildPersonalBsiReminderMessage({
  brandName,
  studentName,
  guardianName,
  programName,
  mode,
  periodLabel,
  amount,
  statusLabel,
  bsi,
}: {
  brandName: string;
  studentName: string;
  guardianName?: string | null;
  programName: string;
  mode: string;
  periodLabel: string;
  amount: number;
  statusLabel: string;
  bsi: PortalBsiInfo;
}) {
  const penerima =
    guardianName && guardianName !== studentName
      ? `${guardianName} (Wali ${studentName})`
      : studentName;
  return [
    "*Assalamu’alaikum Warahmatullahi Wabarakatuh* 🌙",
    `Yth. *${penerima}*`,
    "",
    `Pengingat awal bulan *${periodLabel}* dari *${brandName}* terkait pembayaran iuran ngaji privat bulanan:`,
    `• Nama Santri : *${studentName}*`,
    `• Program     : ${programName} (${mode})`,
    `• Nominal     : *${money(amount)}*`,
    `• Status Saat Ini: ${statusLabel}`,
    "",
    `Silakan transfer khusus ke rekening resmi *${bsi.bankName}* (Kode ${bsi.bankCode}):`,
    `• No. Rek : *${bsi.accountNumber}*`,
    `• a.n.    : *${bsi.accountHolder}*`,
    "",
    "Setelah transfer, mohon unggah foto Bukti TF di portal santri Anda. _Jazakumullahu khairan katsiran._ 🤲",
    "*Wassalamu’alaikum Warahmatullahi Wabarakatuh*",
  ].join("\n");
}

export function buildGroupBsiReminderMessage({
  brandName,
  genderLabel,
  periodLabel,
  unpaidItems,
  bsi,
}: {
  brandName: string;
  genderLabel: "Putra" | "Putri" | "Semua";
  periodLabel: string;
  unpaidItems: { studentName: string; amount: number; statusLabel: string }[];
  bsi: PortalBsiInfo;
}) {
  const labelKelompok =
    genderLabel === "Putra"
      ? "Grup Santri Putra"
      : genderLabel === "Putri"
        ? "Grup Santri Putri"
        : "Seluruh Santri Putra & Putri";

  const listLines =
    unpaidItems.length > 0
      ? unpaidItems
          .map(
            (b, idx) =>
              `${idx + 1}. *${b.studentName}* — ${money(b.amount)} (${b.statusLabel})`,
          )
          .join("\n")
      : `Alhamdulillah, seluruh tagihan ${genderLabel === "Semua" ? "santri" : `santri ${genderLabel}`} bulan ini sudah lunas/terkonfirmasi.`;

  return [
    "*Assalamu’alaikum Warahmatullahi Wabarakatuh* 🌙",
    `Bapak/Ibu Wali & Peserta *${labelKelompok} — ${brandName}*,`,
    "",
    `Memasuki awal bulan *${periodLabel}*, kami informasikan pengingat pembayaran iuran bulanan ngaji privat:`,
    "",
    `🏦 Rekening Resmi (Khusus *${bsi.bankName}* - Kode ${bsi.bankCode}):`,
    `• No. Rek : *${bsi.accountNumber}*`,
    `• a.n.    : *${bsi.accountHolder}*`,
    "",
    `📋 Daftar Tagihan Belum Lunas / Menunggu Verifikasi (${labelKelompok}):`,
    listLines,
    "",
    "Mohon unggah bukti transfer melalui portal masing-masing agar segera diverifikasi Bendahara. _Syukron wa jazakumullahu khairan._ 🤲",
    "*Wassalamu’alaikum Warahmatullahi Wabarakatuh*",
  ].join("\n");
}
