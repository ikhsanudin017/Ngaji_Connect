"use client";

import Link from "next/link";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { jakartaDate, money } from "@/lib/domain";
import { api } from "@/lib/client";
import {
  buildGroupBsiReminderMessage,
  buildPersonalBsiReminderMessage,
  LOGO_PRESETS,
  normalizeWaDigits,
  THEME_PRESETS,
  type ThemeId,
  type UiGender,
} from "@/lib/portal";
import { PasswordInput } from "../ui/password-input";
import { PortalModal } from "./portal-modal";
import {
  compressImageFileToDataUrl,
  copyTextWithToast,
  type AdminStudentRow,
  type AdminTeacherRow,
  type PortalDashboardPayload,
  type PortalInvoiceRow,
} from "./portal-helpers";

type AdminTab =
  | "santri"
  | "bendahara"
  | "gaji_pengajar"
  | "pengajar"
  | "rapor"
  | "logo_tema"
  | "pengaturan";

export function AdminPortal({
  data,
  onRefresh,
  onToggleDark,
}: {
  data: PortalDashboardPayload;
  onRefresh: () => Promise<void>;
  onToggleDark?: () => void;
}) {
  const admin = data.admin!;
  const isSuperAdmin = admin.canEditSettings;
  const [activeTab, setActiveTab] = useState<AdminTab>(
    isSuperAdmin ? "santri" : "bendahara",
  );
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [busyAction, setBusyAction] = useState(false);

  // Santri Add/Edit Modal
  const [santriModalOpen, setSantriModalOpen] = useState(false);
  const [editingSantriId, setEditingSantriId] = useState<string>("");
  const [sName, setSName] = useState("");
  const [sGender, setSGender] = useState<UiGender>("Putra");
  const [sTeacherId, setSTeacherId] = useState("");
  const [sProgramId, setSProgramId] = useState(data.programs[0]?.id ?? "");
  const [sMode, setSMode] = useState<"Online" | "Offline">("Online");
  const [sSchedule, setSSchedule] = useState("Senin & Kamis, 16.00 WIB");
  const [sPlatform, setSPlatform] = useState("Google Meet");
  const [sLink, setSLink] = useState("");
  const [sWhatsapp, setSWhatsapp] = useState("");
  const [sDomicile, setSDomicile] = useState("");
  const [sPassword, setSPassword] = useState("");

  // Invoice Proof & Edit BSI Modals
  const [previewInvoice, setPreviewInvoice] = useState<PortalInvoiceRow | null>(null);
  const [bsiModalOpen, setBsiModalOpen] = useState(false);
  const [bsiBank, setBsiBank] = useState(data.bsi.bankName);
  const [bsiCode, setBsiCode] = useState(data.bsi.bankCode);
  const [bsiRek, setBsiRek] = useState(data.bsi.accountNumber);
  const [bsiHolder, setBsiHolder] = useState(data.bsi.accountHolder);

  // WA Reminder Modal
  const [waModalOpen, setWaModalOpen] = useState(false);

  // Honor & Pay Teacher Modals
  const [quickHonor, setQuickHonor] = useState(data.settings.honorPerSantriBulan);
  const [payTeacher, setPayTeacher] = useState<AdminTeacherRow | null>(null);
  const [payStatus, setPayStatus] = useState<"SUDAH_DIGAJI" | "BELUM_DIGAJI">("SUDAH_DIGAJI");
  const [payBonus, setPayBonus] = useState(0);
  const [payDate, setPayDate] = useState(() => jakartaDate());
  const [payNote, setPayNote] = useState("");
  const [payProofName, setPayProofName] = useState("");
  const [payProofUrl, setPayProofUrl] = useState("");
  const [previewSalaryTeacher, setPreviewSalaryTeacher] = useState<AdminTeacherRow | null>(null);

  // Invite & Add Teacher Modals
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [invLabel, setInvLabel] = useState("");
  const [invGender, setInvGender] = useState<UiGender>("Putra");

  const [addTeacherOpen, setAddTeacherOpen] = useState(false);
  const [tName, setTName] = useState("");
  const [tGender, setTGender] = useState<UiGender>("Putra");
  const [tPhone, setTPhone] = useState("");
  const [tBank, setTBank] = useState("Bank Syariah Indonesia (BSI)");
  const [tRek, setTRek] = useState("");
  const [tHolder, setTHolder] = useState("");
  const [tPass, setTPass] = useState("");
  const [createdTeacherInfo, setCreatedTeacherInfo] = useState<{
    name: string;
    gender: UiGender;
    email: string;
    password: string;
    waGroupPengajar: string;
    waGroupSantri: string;
  } | null>(null);

  // Logo & Brand & Programs & WA Groups state
  const [logoShow, setLogoShow] = useState(data.settings.logoConfig.showLogo !== false);
  const [logoMode, setLogoMode] = useState<"preset" | "custom">(
    data.settings.logoConfig.mode || "preset",
  );
  const [logoPresetId, setLogoPresetId] = useState(
    data.settings.logoConfig.presetId || "nun_emerald",
  );
  const [logoCustomUrl, setLogoCustomUrl] = useState(
    data.settings.logoConfig.customDataUrl || "",
  );
  const [logoCustomName, setLogoCustomName] = useState(
    data.settings.logoConfig.customName || "",
  );

  const [brandName, setBrandName] = useState(data.settings.name);
  const [brandTagline, setBrandTagline] = useState(data.settings.tagline);
  const [brandWa, setBrandWa] = useState(data.settings.whatsapp);
  const [areaOffline, setAreaOffline] = useState(data.settings.areaOffline);
  const [honorSetting, setHonorSetting] = useState(data.settings.honorPerSantriBulan);
  const [reminderDay, setReminderDay] = useState(data.settings.reminderDayStart);

  const [progDrafts, setProgDrafts] = useState(data.programs);
  const [syncUnpaid, setSyncUnpaid] = useState(true);

  const [wgSantriPutra, setWgSantriPutra] = useState(data.settings.waGroups.santriPutra);
  const [wgSantriPutri, setWgSantriPutri] = useState(data.settings.waGroups.santriPutri);
  const [wgPengajarPutra, setWgPengajarPutra] = useState(
    data.settings.waGroups.pengajarPutra,
  );
  const [wgPengajarPutri, setWgPengajarPutri] = useState(
    data.settings.waGroups.pengajarPutri,
  );

  const totalSantri = admin.students.length;
  const waitingPlacement = admin.students.filter((s) => !s.teacherId).length;
  const currentMonthBills = admin.invoices.filter((i) => i.period === data.currentPeriod);
  const paidIncome = currentMonthBills
    .filter((i) => i.statusLabel === "Lunas")
    .reduce((acc, cur) => acc + cur.amount, 0);
  const waitingVerifyCount = currentMonthBills.filter(
    (i) => i.statusLabel === "Menunggu Verifikasi",
  ).length;
  const unpaidCount = currentMonthBills.filter((i) => i.statusLabel !== "Lunas").length;

  function toggleReveal(id: string) {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function runAction(
    payload: Record<string, unknown>,
    successMsg?: string,
  ) {
    setBusyAction(true);
    try {
      const res = await api("/api/portal/action", "POST", payload);
      if (successMsg) toast.success(successMsg);
      await onRefresh();
      return res;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Aksi gagal diproses.");
      throw err;
    } finally {
      setBusyAction(false);
    }
  }

  function openAddSantri() {
    setEditingSantriId("");
    setSName("");
    setSGender("Putra");
    setSTeacherId("");
    setSProgramId(data.programs[0]?.id ?? "");
    setSMode("Online");
    setSSchedule("Senin & Kamis, 16.00 WIB");
    setSPlatform("Google Meet");
    setSLink("");
    setSWhatsapp("");
    setSDomicile("");
    setSPassword("");
    setSantriModalOpen(true);
  }

  function openEditSantri(s: AdminStudentRow) {
    setEditingSantriId(s.id);
    setSName(s.name);
    setSGender(s.gender);
    setSTeacherId(s.teacherId);
    setSProgramId(s.programId || data.programs[0]?.id || "");
    setSMode(s.learningMode === "Offline" ? "Offline" : "Online");
    setSSchedule(s.schedulePreference || "Senin & Kamis, 16.00 WIB");
    setSPlatform(s.onlinePlatform || "Google Meet");
    setSLink(s.learningLink || "");
    setSWhatsapp(s.whatsapp || "");
    setSDomicile(s.domicile || "");
    setSPassword("");
    setSantriModalOpen(true);
  }

  async function handleSaveSantri(e: React.FormEvent) {
    e.preventDefault();
    await runAction(
      {
        action: "save-santri",
        ...(editingSantriId ? { id: editingSantriId } : {}),
        name: sName.trim(),
        gender: sGender,
        teacherId: sTeacherId,
        programId: sProgramId,
        learningMode: sMode,
        schedulePreference: sSchedule.trim(),
        onlinePlatform: sMode === "Online" ? sPlatform : "",
        learningLink: sMode === "Online" ? sLink.trim() : "",
        whatsapp: sWhatsapp.trim(),
        domicile: sDomicile.trim(),
        password: sPassword.trim(),
      },
      editingSantriId ? "Data santri diperbarui!" : "Santri baru ditambahkan!",
    );
    setSantriModalOpen(false);
  }

  async function handleDeleteSantri(s: AdminStudentRow) {
    if (!window.confirm(`Hapus/arsipkan akun santri ${s.name}?`)) return;
    await runAction(
      { action: "delete-santri", id: s.id },
      `Akun santri ${s.name} berhasil dinonaktifkan.`,
    );
  }

  async function handleDeleteTeacher(t: AdminTeacherRow) {
    if (
      !window.confirm(
        `Hapus akun pengajar ${t.name}? Santri binaannya akan kembali ke Menunggu Penempatan Admin.`,
      )
    )
      return;
    await runAction(
      { action: "delete-pengajar", id: t.id },
      "Akun pengajar dihapus. Santri terkait dikembalikan ke Menunggu Penempatan.",
    );
  }

  function openPayTeacherModal(t: AdminTeacherRow) {
    setPayTeacher(t);
    setPayStatus("SUDAH_DIGAJI");
    setPayBonus(t.salary.bonusAmount || 0);
    setPayDate(t.salary.paidDate || jakartaDate());
    setPayNote(t.salary.adminNote || "");
    setPayProofName(t.salary.proofFileName || "");
    setPayProofUrl(t.salary.proofDataUrl || "");
  }

  async function handlePayTeacherFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const url = await compressImageFileToDataUrl(f, 800, 0.72);
      setPayProofName(f.name);
      setPayProofUrl(url);
    } catch {
      toast.error("Gagal memproses bukti transfer gaji.");
    }
  }

  async function handlePayTeacherSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!payTeacher) return;
    await runAction(
      {
        action: "pay-teacher",
        teacherId: payTeacher.id,
        status: payStatus,
        bonusAmount: payBonus,
        paidDate: payDate,
        adminNote: payNote,
        proofFileName: payProofName,
        proofDataUrl: payProofUrl,
      },
      "Status gaji & bukti transfer pengajar berhasil disimpan!",
    );
    setPayTeacher(null);
  }

  async function handleCreateTeacherSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = (await runAction({
      action: "create-pengajar",
      name: tName.trim(),
      gender: tGender,
      whatsapp: tPhone.trim(),
      bankName: tBank.trim(),
      bankAccountNumber: tRek.trim(),
      bankAccountHolder: tHolder.trim(),
      password: tPass.trim(),
    })) as {
      name: string;
      gender: UiGender;
      email: string;
      password: string;
      waGroupPengajar: string;
      waGroupSantri: string;
    };
    setAddTeacherOpen(false);
    setTName("");
    setTPhone("");
    setTRek("");
    setTHolder("");
    setTPass("");
    setCreatedTeacherInfo(res);
  }

  async function handleCustomLogoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const url = await compressImageFileToDataUrl(f, 320, 0.85);
      setLogoMode("custom");
      setLogoCustomUrl(url);
      setLogoCustomName(f.name);
    } catch {
      toast.error("Gagal memproses gambar logo.");
    }
  }

  const genderTeachersForModal = admin.teachers.filter((t) => t.gender === sGender);
  const editingStudentObj = admin.students.find((s) => s.id === editingSantriId);

  // WA Group messages
  const groupPutraMsg = buildGroupBsiReminderMessage({
    brandName: data.settings.name,
    genderLabel: "Putra",
    periodLabel: data.currentPeriodLabel,
    unpaidItems: currentMonthBills
      .filter((b) => b.statusLabel !== "Lunas" && b.studentGender === "Putra")
      .map((b) => ({
        studentName: b.studentName || "Santri",
        amount: b.amount,
        statusLabel: b.statusLabel,
      })),
    bsi: data.bsi,
  });

  const groupPutriMsg = buildGroupBsiReminderMessage({
    brandName: data.settings.name,
    genderLabel: "Putri",
    periodLabel: data.currentPeriodLabel,
    unpaidItems: currentMonthBills
      .filter((b) => b.statusLabel !== "Lunas" && b.studentGender === "Putri")
      .map((b) => ({
        studentName: b.studentName || "Santri",
        amount: b.amount,
        statusLabel: b.statusLabel,
      })),
    bsi: data.bsi,
  });

  const unpaidTargetStudents = admin.students.filter((s) => {
    const bill = currentMonthBills.find((b) => b.studentId === s.id);
    return bill && bill.statusLabel !== "Lunas";
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Admin Header */}
      <div className="theme-primary-bg text-white rounded-3xl p-6 sm:p-8 mb-6 shadow-soft-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 bg-white/15 px-3 py-1 rounded-full text-xs font-semibold text-amber-200 mb-2">
            <span>
              {data.settings.name} • {data.actorName}
            </span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl">
            Pusat Kendali Admin &amp; Bendahara
          </h1>
          <p className="text-xs sm:text-sm text-white/90 mt-1">
            Pengingat WA iuran bulanan, rekening &amp; gaji/bukti transfer pengajar, logo &amp; tema
            web, ubah program/tarif, serta kelola akun.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setWaModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-heading font-bold text-xs transition shadow-xs"
          >
            Pengingat WA Iuran ({unpaidCount})
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={openAddSantri}
              className="px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-stone-100 font-heading font-bold text-xs transition"
            >
              + Tambah Santri
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-stone-200 dark:border-slate-800 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Total Santri
          </span>
          <p className="font-heading font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white mt-1">
            {totalSantri}
          </p>
          <span
            className={`text-[11px] font-bold ${
              waitingPlacement > 0
                ? "text-rose-600 dark:text-rose-400"
                : "theme-primary-text"
            } mt-1 block`}
          >
            {waitingPlacement > 0
              ? `${waitingPlacement} Menunggu Penempatan`
              : "Semua sudah ditempatkan"}
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-stone-200 dark:border-slate-800 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Honor / Santri / Bulan
          </span>
          <p className="font-heading font-extrabold text-xl sm:text-2xl theme-accent-text mt-1">
            {money(data.settings.honorPerSantriBulan)}
          </p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
            Dapat diubah kapan saja oleh Admin
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-stone-200 dark:border-slate-800 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Iuran BSI Lunas ({data.currentPeriodLabel})
          </span>
          <p className="font-heading font-extrabold text-xl sm:text-2xl theme-primary-text mt-1">
            {money(paidIncome)}
          </p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
            Khusus {data.bsi.bankName} ({data.bsi.bankCode})
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-stone-200 dark:border-slate-800 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Bukti TF Santri Perlu Dicek
          </span>
          <p className="font-heading font-extrabold text-2xl sm:text-3xl text-amber-600 dark:text-amber-400 mt-1">
            {waitingVerifyCount}
          </p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
            Menunggu verifikasi Bendahara
          </span>
        </div>
      </div>

      {/* 7 Admin Navigation Tabs */}
      <div className="flex flex-wrap gap-2 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-stone-200 dark:border-slate-800 mb-6 shadow-2xs">
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab("santri")}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 ${
              activeTab === "santri"
                ? "theme-primary-bg text-white"
                : "text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800"
            }`}
          >
            <span>Santri &amp; Penempatan</span>
            {waitingPlacement > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-rose-500 text-white font-extrabold">
                {waitingPlacement}
              </span>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab("bendahara")}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 ${
            activeTab === "bendahara"
              ? "theme-primary-bg text-white"
              : "text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800"
          }`}
        >
          <span>Iuran BSI &amp; Pengingat WA</span>
          {waitingVerifyCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-400 text-slate-950 font-extrabold">
              {waitingVerifyCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("gaji_pengajar")}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
            activeTab === "gaji_pengajar"
              ? "theme-primary-bg text-white"
              : "text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800"
          }`}
        >
          Rekening &amp; Gaji Pengajar
        </button>
        {isSuperAdmin && (
          <>
            <button
              type="button"
              onClick={() => setActiveTab("pengajar")}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                activeTab === "pengajar"
                  ? "theme-primary-bg text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800"
              }`}
            >
              Akun Pengajar &amp; Undangan ({admin.teachers.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("rapor")}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                activeTab === "rapor"
                  ? "theme-primary-bg text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800"
              }`}
            >
              Rapor Otomatis
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("logo_tema")}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                activeTab === "logo_tema"
                  ? "theme-primary-bg text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800"
              }`}
            >
              Logo &amp; Desain Tema
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("pengaturan")}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                activeTab === "pengaturan"
                  ? "theme-primary-bg text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800"
              }`}
            >
              Nama Web, Program &amp; Tarif
            </button>
          </>
        )}
      </div>

      {/* TAB 1: SANTRI & PENENTUAN PENGAJAR */}
      {activeTab === "santri" && isSuperAdmin && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                Data Santri &amp; Penentuan Pengajar oleh Admin
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Putra dipasangkan dengan Ustadz; Putri dipasangkan dengan Ustadzah. Password akun
                tersinkronisasi otomatis.
              </p>
            </div>
            <Link
              href="/dashboard/santri"
              className="text-xs font-bold theme-primary-text hover:underline shrink-0"
            >
              Impor / Ekspor Lanjutan →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-sandWarm dark:bg-slate-800/70 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 border-b border-stone-200 dark:border-slate-800">
                  <th className="py-3.5 px-4">Santri &amp; Akun</th>
                  <th className="py-3.5 px-4">Program &amp; Mode</th>
                  <th className="py-3.5 px-4">Tentukan Pengajar (Admin)</th>
                  <th className="py-3.5 px-4">Link Kelas Online</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-slate-800 text-xs sm:text-sm">
                {admin.students.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Belum ada data santri aktif.
                    </td>
                  </tr>
                ) : (
                  admin.students.map((s) => {
                    const isPutra = s.gender === "Putra";
                    const genderTeachers = admin.teachers.filter((t) => t.gender === s.gender);
                    const revealed = Boolean(revealedIds[s.id]);
                    return (
                      <tr key={s.id} className="hover:bg-stone-50/80 dark:hover:bg-slate-800/40">
                        <td className="py-4 px-4">
                          <div className="font-bold text-slate-900 dark:text-white">{s.name}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                isPutra
                                  ? "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200"
                                  : "bg-pink-100 text-pink-900 dark:bg-pink-950 dark:text-pink-200"
                              }`}
                            >
                              {s.gender}
                            </span>
                            <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                              {s.email || s.username}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                              • Pass:{" "}
                              <code className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                                {s.currentPassword
                                  ? revealed
                                    ? s.currentPassword
                                    : "••••••"
                                  : "Terenkripsi"}
                              </code>
                              {s.currentPassword && (
                                <button
                                  type="button"
                                  aria-label={
                                    revealed ? "Sembunyikan password santri" : "Lihat password santri"
                                  }
                                  onClick={() => toggleReveal(s.id)}
                                  className="p-1 rounded hover:bg-stone-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                                >
                                  {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
                                </button>
                              )}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-bold theme-primary-text block">
                            {s.programName}
                          </span>
                          <span className="text-xs text-slate-600 dark:text-slate-300">
                            {s.learningMode}
                            {s.learningMode === "Online" && s.onlinePlatform
                              ? ` (${s.onlinePlatform})`
                              : ""}
                          </span>
                          <span className="text-[11px] text-slate-400 block">
                            {s.schedulePreference || "Jadwal fleksibel"}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <select
                            aria-label={`Pilih pengajar untuk ${s.name}`}
                            disabled={busyAction}
                            value={s.teacherId}
                            onChange={(e) =>
                              runAction(
                                {
                                  action: "assign-teacher",
                                  studentId: s.id,
                                  teacherId: e.target.value,
                                },
                                "Penempatan pengajar diperbarui!",
                              )
                            }
                            className={`px-3 py-2 rounded-xl border text-xs font-bold ${
                              s.teacherId
                                ? "theme-soft-badge"
                                : "bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200"
                            }`}
                          >
                            <option value="">
                              -- Menunggu Penempatan ({isPutra ? "Ustadz" : "Ustadzah"}) --
                            </option>
                            {genderTeachers.map((gt) => (
                              <option key={gt.id} value={gt.id}>
                                {gt.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-4 px-4">
                          {s.learningMode === "Online" ? (
                            s.teacherId ? (
                              s.learningLink ? (
                                <div>
                                  <a
                                    href={s.learningLink}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline block truncate max-w-[160px]"
                                  >
                                    {s.learningLink} ↗
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      runAction(
                                        { action: "regenerate-link", studentId: s.id },
                                        `Link kelas online baru dibuat untuk ${s.name}!`,
                                      )
                                    }
                                    className="mt-1 text-[11px] bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-stone-200 dark:hover:bg-slate-700 px-2 py-0.5 rounded"
                                  >
                                    Buat Ulang
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    runAction(
                                      { action: "regenerate-link", studentId: s.id },
                                      `Link kelas online diaktifkan untuk ${s.name}!`,
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-bold"
                                >
                                  + Aktifkan Link
                                </button>
                              )
                            ) : (
                              <span className="text-[11px] text-amber-800 dark:text-amber-300">
                                Tentukan pengajar dulu
                              </span>
                            )
                          ) : (
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              Offline ({s.domicile || "-"})
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-right space-x-1 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditSantri(s)}
                            className="px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:opacity-90 text-xs font-semibold transition"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSantri(s)}
                            className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-600 text-rose-700 dark:text-rose-200 hover:text-white text-xs font-bold transition"
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: IURAN BSI & PENGINGAT WA */}
      {activeTab === "bendahara" && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-stone-200 dark:border-slate-800 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider theme-primary-text">
                Rekening Resmi Iuran Bulanan ({data.bsi.bankName} • Kode {data.bsi.bankCode})
              </span>
              <p className="font-mono font-bold text-base mt-1">
                No. Rek: {data.bsi.accountNumber}{" "}
                <span className="font-sans font-normal text-xs text-slate-600 dark:text-slate-300">
                  a.n. {data.bsi.accountHolder}
                </span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Pengingat otomatis aktif setiap tanggal{" "}
                <strong>{data.settings.reminderDayStart}</strong> awal bulan ke grup Putra/Putri
                &amp; WA pribadi.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setWaModalOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold"
              >
                Kirim Pengingat WA Grup &amp; Pribadi
              </button>
              <button
                type="button"
                onClick={() => {
                  setBsiBank(data.bsi.bankName);
                  setBsiCode(data.bsi.bankCode);
                  setBsiRek(data.bsi.accountNumber);
                  setBsiHolder(data.bsi.accountHolder);
                  setBsiModalOpen(true);
                }}
                className="px-3.5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold"
              >
                Edit Rekening BSI
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 shadow-2xs overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                  Data Iuran Bulanan (BSI), Bukti TF &amp; Pengingat WA
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Klik <strong>WA Wali</strong> untuk mengirim pengingat langsung ke nomor WA
                  wali/santri yang belum/menunggu bayar.
                </p>
              </div>
              <button
                type="button"
                disabled={busyAction}
                onClick={() =>
                  runAction(
                    { action: "sync-monthly-invoices" },
                    `Tagihan ${data.currentPeriodLabel} disinkronkan!`,
                  )
                }
                className="px-4 py-2 rounded-xl theme-primary-bg text-white text-xs font-bold"
              >
                Sinkronkan Tagihan {data.currentPeriodLabel}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-sandWarm dark:bg-slate-800/70 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 border-b border-stone-200 dark:border-slate-800">
                    <th className="py-3.5 px-4">Santri &amp; WA</th>
                    <th className="py-3.5 px-4">Nominal (BSI)</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Bukti Transfer</th>
                    <th className="py-3.5 px-4 text-right">Aksi Bendahara &amp; WA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-slate-800 text-xs sm:text-sm">
                  {admin.invoices.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Belum ada tagihan tercatat.
                      </td>
                    </tr>
                  ) : (
                    admin.invoices.map((item) => {
                      let badgeClass =
                        "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200";
                      if (item.statusLabel === "Lunas") {
                        badgeClass =
                          "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200";
                      } else if (item.statusLabel === "Menunggu Verifikasi") {
                        badgeClass =
                          "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200";
                      }
                      const waDigits = normalizeWaDigits(item.studentWhatsapp);
                      const msg = buildPersonalBsiReminderMessage({
                        brandName: data.settings.name,
                        studentName: item.studentName || "Santri",
                        guardianName: item.guardianName,
                        programName: item.programName || "Ngaji Privat",
                        mode: item.learningMode || "Online",
                        periodLabel: item.periodLabel,
                        amount: item.amount,
                        statusLabel: item.statusLabel,
                        bsi: data.bsi,
                      });
                      const waUrl = waDigits
                        ? `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`
                        : `https://wa.me/?text=${encodeURIComponent(msg)}`;

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-stone-50/80 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-4 px-4">
                            <span className="font-bold text-slate-900 dark:text-white block">
                              {item.studentName}{" "}
                              <span className="text-[11px] font-normal text-slate-500">
                                ({item.studentGender})
                              </span>
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              {item.periodLabel} • WA: {item.studentWhatsapp || "-"}
                            </span>
                          </td>
                          <td className="py-4 px-4">
                            <span className="font-heading font-bold theme-primary-text block">
                              {money(item.amount)}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {data.bsi.bankName} ({data.bsi.bankCode})
                            </span>
                          </td>
                          <td className="py-4 px-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${badgeClass}`}
                            >
                              {item.statusLabel}
                            </span>
                            {item.lastReminderSentAt && (
                              <span className="text-[10px] theme-primary-text block mt-1">
                                Diingatkan WA: {item.lastReminderSentAt}
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-4">
                            {item.proofDataUrl ? (
                              <button
                                type="button"
                                onClick={() => setPreviewInvoice(item)}
                                className="px-3 py-1.5 rounded-xl theme-soft-badge border text-xs font-bold transition"
                              >
                                Lihat Bukti TF
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">Belum diunggah</span>
                            )}
                          </td>
                          <td className="py-4 px-4 text-right space-x-1 whitespace-nowrap">
                            {item.statusLabel !== "Lunas" ? (
                              <>
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={() =>
                                    runAction({
                                      action: "log-wa-reminder",
                                      kind: "WA Pribadi Wali/Santri",
                                      target: item.studentName || "Santri",
                                      summary: `Pengingat iuran ${item.periodLabel}`,
                                      invoiceId: item.id,
                                    }).catch(() => {})
                                  }
                                  className="inline-block px-2.5 py-1.5 rounded-lg bg-goldSoft dark:bg-amber-950/70 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-800 text-xs font-bold"
                                >
                                  WA Wali ↗
                                </a>
                                <button
                                  type="button"
                                  onClick={() =>
                                    runAction(
                                      { action: "verify-iuran", invoiceId: item.id },
                                      "Iuran BSI berhasil diverifikasi LUNAS!",
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-lg theme-primary-bg text-white text-xs font-bold"
                                >
                                  ✓ Lunas
                                </button>
                                {item.proofDataUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      runAction(
                                        { action: "reject-iuran", invoiceId: item.id },
                                        "Bukti TF ditolak & santri diminta upload ulang.",
                                      )
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-600 text-amber-900 hover:text-white text-xs font-bold"
                                  >
                                    ✕ Tolak
                                  </button>
                                )}
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(
                                    { action: "unpay-iuran", invoiceId: item.id },
                                    "Status iuran dikembalikan ke Belum Bayar.",
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium"
                              >
                                Batal Lunas
                              </button>
                            )}
                            {isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Hapus tagihan ${item.periodLabel} ini?`)) {
                                    runAction(
                                      { action: "delete-iuran", invoiceId: item.id },
                                      "Tagihan dihapus.",
                                    );
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-600 text-rose-700 dark:text-rose-200 hover:text-white text-xs font-bold"
                              >
                                Hapus
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REKENING & GAJI PENGAJAR */}
      {activeTab === "gaji_pengajar" && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-stone-200 dark:border-slate-800 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider theme-accent-text">
                Pengaturan Honor Bulanan Pengajar
              </span>
              <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white mt-0.5">
                Honor per Santri / Bulan Saat Ini:{" "}
                <span className="theme-primary-text">
                  {money(data.settings.honorPerSantriBulan)}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Total gaji pengajar otomatis = (Jumlah santri binaan × Honor per santri) +
                Bonus/Tambahan.
              </p>
            </div>
            {isSuperAdmin && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    { action: "update-honor-rate", honorPerSantriBulan: quickHonor },
                    `Honor per santri/bulan diubah menjadi ${money(quickHonor)}!`,
                  );
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="number"
                  min={0}
                  step={5000}
                  required
                  value={quickHonor}
                  onChange={(e) => setQuickHonor(Number(e.target.value))}
                  className="w-36 px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm font-extrabold"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl theme-primary-bg text-white text-xs font-bold shrink-0"
                >
                  Ubah Tarif / Santri
                </button>
              </form>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 shadow-2xs overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-slate-800">
              <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                Rekening Aktif &amp; Status Gaji Pengajar ({data.currentPeriodLabel})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-sandWarm dark:bg-slate-800/70 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 border-b border-stone-200 dark:border-slate-800">
                    <th className="py-3.5 px-4">Pengajar</th>
                    <th className="py-3.5 px-4">Rekening Aktif Pengajar</th>
                    <th className="py-3.5 px-4">Santri × Tarif = Total</th>
                    <th className="py-3.5 px-4">Status Gaji</th>
                    <th className="py-3.5 px-4 text-right">Bukti &amp; Aksi Gaji</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-slate-800 text-xs sm:text-sm">
                  {admin.teachers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Belum ada pengajar terdaftar.
                      </td>
                    </tr>
                  ) : (
                    admin.teachers.map((p) => {
                      const isPaid = p.salary.status === "SUDAH_DIGAJI";
                      return (
                        <tr
                          key={p.id}
                          className="hover:bg-stone-50/80 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-4 px-4">
                            <span className="font-bold text-slate-900 dark:text-white block">
                              {p.name}
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                p.gender === "Putra"
                                  ? "text-sky-700 dark:text-sky-300"
                                  : "text-pink-700 dark:text-pink-300"
                              }`}
                            >
                              {p.gender === "Putra" ? "Ustadz (Putra)" : "Ustadzah (Putri)"}
                            </span>
                          </td>
                          <td className="py-4 px-4">
                            {p.bankAccountNumber ? (
                              <>
                                <span className="font-bold block">{p.bankName || "Bank"}</span>
                                <span className="font-mono text-xs theme-primary-text font-bold">
                                  {p.bankAccountNumber}
                                </span>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                                  a.n. {p.bankAccountHolder || "-"}
                                </span>
                              </>
                            ) : (
                              <span className="text-xs text-rose-600 font-semibold">
                                Belum diisi pengajar
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-4">
                            <span className="text-xs text-slate-600 dark:text-slate-300 block">
                              {p.binaanCount} santri × {money(p.salary.ratePerStudent)}
                            </span>
                            <span className="font-heading font-extrabold text-sm theme-primary-text">
                              {money(p.salary.totalSalary)}
                            </span>
                          </td>
                          <td className="py-4 px-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                isPaid
                                  ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
                                  : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                              }`}
                            >
                              {isPaid ? "✓ Sudah Digaji" : "Belum Digaji"}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-right space-y-1.5">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              {p.salary.proofDataUrl && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewSalaryTeacher(p)}
                                  className="px-2.5 py-1.5 rounded-lg theme-soft-badge border text-xs font-bold"
                                >
                                  Lihat Bukti Gaji
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openPayTeacherModal(p)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                                  isPaid
                                    ? "bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                                    : "theme-primary-bg text-white"
                                }`}
                              >
                                {isPaid ? "Edit / Upload Bukti" : "Bayar & Upload Bukti"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: AKUN PENGAJAR & UNDANGAN */}
      {activeTab === "pengajar" && isSuperAdmin && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-stone-200 dark:border-slate-800 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                  Kode Undangan Pendaftaran Pengajar Baru
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Calon pengajar mendaftar di <code>/daftar-pengajar</code> dengan kode undangan
                  agar otomatis masuk ke Grup WA Putra/Putri terpisah.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInvLabel("");
                  setInvGender("Putra");
                  setInviteModalOpen(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold"
              >
                + Buat Kode Undangan Baru
              </button>
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              {admin.invites.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada kode undangan aktif.</p>
              ) : (
                admin.invites.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-4 rounded-2xl bg-sandWarm dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold block">{inv.label}</span>
                      <span className="text-[11px] font-mono theme-primary-text font-bold block mt-0.5">
                        Kode: {inv.inviteCode} ({inv.genderTarget})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          copyTextWithToast(
                            inv.inviteCode,
                            `Kode undangan ${inv.inviteCode} disalin!`,
                          )
                        }
                        className="px-3 py-1.5 rounded-xl theme-primary-bg text-white text-xs font-bold"
                      >
                        Salin Kode
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Hapus kode undangan ${inv.inviteCode}?`)) {
                            runAction(
                              { action: "delete-invite", id: inv.id },
                              "Kode undangan dihapus.",
                            );
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-600 text-rose-700 dark:text-rose-200 hover:text-white text-xs font-bold"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 shadow-2xs overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                  Daftar Ustadz &amp; Ustadzah Terdaftar
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Setiap pengajar masuk melalui Portal Pengajar menggunakan email/username &amp;
                  password pribadinya.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddTeacherOpen(true)}
                className="px-4 py-2 rounded-xl theme-primary-bg text-white text-xs font-bold"
              >
                + Daftarkan Pengajar Baru
              </button>
            </div>
            <div className="grid md:grid-cols-2 gap-4 p-5 sm:p-6">
              {admin.teachers.map((p) => {
                const isUstadz = p.gender === "Putra";
                const revealed = Boolean(revealedIds[p.id]);
                return (
                  <div
                    key={p.id}
                    className="p-5 rounded-2xl bg-sandWarm dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            isUstadz
                              ? "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200"
                              : "bg-pink-100 text-pink-900 dark:bg-pink-950 dark:text-pink-200"
                          }`}
                        >
                          {isUstadz ? "Ustadz (Putra)" : "Ustadzah (Putri)"} •{" "}
                          {p.teacherCode || p.username}
                        </span>
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                          {p.binaanCount} Santri
                        </span>
                      </div>
                      <h4 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                        {p.name}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span>
                          Email/User: <code>{p.email || p.username}</code>
                        </span>
                        <span>
                          • Pass:{" "}
                          <code>
                            {p.currentPassword
                              ? revealed
                                ? p.currentPassword
                                : "••••••"
                              : "Terenkripsi"}
                          </code>
                        </span>
                        {p.currentPassword && (
                          <button
                            type="button"
                            aria-label={
                              revealed ? "Sembunyikan password pengajar" : "Lihat password pengajar"
                            }
                            onClick={() => toggleReveal(p.id)}
                            className="p-1 rounded hover:bg-stone-200 dark:hover:bg-slate-700"
                          >
                            {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
                          </button>
                        )}
                      </p>
                      <p className="text-xs text-slate-700 dark:text-slate-200 mt-2">
                        <strong>Santri Binaan:</strong>{" "}
                        {p.binaanNames.length
                          ? p.binaanNames.join(", ")
                          : "Belum ada santri binaan"}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-stone-200 dark:border-slate-700 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleDeleteTeacher(p)}
                        className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-600 text-rose-700 dark:text-rose-200 hover:text-white text-xs font-bold transition"
                      >
                        Hapus Akun Pengajar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: RAPOR OTOMATIS */}
      {activeTab === "rapor" && isSuperAdmin && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-slate-800">
            <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
              Rekap Otomatis Penilaian Akhir Seluruh Santri
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Dihitung otomatis oleh sistem berdasarkan rata-rata evaluasi pertemuan dari
              Ustadz/Ustadzah.
            </p>
          </div>
          <div className="divide-y divide-stone-200 dark:divide-slate-800">
            {admin.students.map((s) => {
              const teacher = admin.teachers.find((t) => t.id === s.teacherId);
              return (
                <div key={s.id} className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <span className="font-heading font-bold text-base text-slate-900 dark:text-white">
                        {s.name}
                      </span>
                      <span className="text-xs theme-primary-text font-bold ml-2">
                        ({s.programName})
                      </span>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Pembimbing: <strong>{teacher?.name || "Belum ditempatkan"}</strong> • Total
                      Pertemuan: <strong>{s.autoEval.totalSesi}x</strong>
                    </span>
                  </div>
                  {s.autoEval.hasSessions ? (
                    <div className="grid md:grid-cols-4 gap-3 text-xs">
                      <div className="p-3 rounded-2xl theme-soft-badge border">
                        <span className="text-[10px] font-bold uppercase block">
                          Nilai Akhir Otomatis
                        </span>
                        <span className="font-heading font-extrabold text-xl">
                          {s.autoEval.skorAkhir}/100
                        </span>
                        <span className="text-[11px] font-bold block">
                          {s.autoEval.predikat.label}
                        </span>
                      </div>
                      {s.autoEval.indikatorLabels.map((lbl, idx) => (
                        <div
                          key={lbl}
                          className="p-3 rounded-2xl bg-sandWarm dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700"
                        >
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block line-clamp-1">
                            {lbl}
                          </span>
                          <span className="font-heading font-extrabold text-lg mt-1 block">
                            {s.autoEval.rataIndikator[idx]}/100
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic">
                      Belum ada catatan pertemuan untuk dihitung.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 6: LOGO & DESAIN TEMA */}
      {activeTab === "logo_tema" && isSuperAdmin && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-slate-800 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider theme-accent-text">
                  Desain &amp; Tampilan Web
                </span>
                <h3 className="font-heading font-bold text-xl text-slate-900 dark:text-white mt-0.5">
                  Pilih Tema Desain &amp; Mode Terang / Gelap
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Perubahan tema langsung disimpan ke PostgreSQL dan diterapkan ke seluruh halaman web.
                </p>
              </div>
              {onToggleDark && (
                <button
                  type="button"
                  onClick={onToggleDark}
                  className="px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-stone-300 dark:border-slate-700 text-xs font-bold flex items-center gap-2 self-start"
                >
                  <span>🌙 / ☀️ Ganti Mode Terang / Gelap</span>
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {Object.values(THEME_PRESETS).map((t) => {
                const active = data.settings.themeId === t.id;
                return (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() =>
                      runAction(
                        { action: "save-theme", themeId: t.id as ThemeId },
                        `Tema "${t.name}" diterapkan!`,
                      )
                    }
                    className={`text-left cursor-pointer p-5 rounded-2xl border-2 transition ${
                      active
                        ? "border-emerald-700 dark:border-amber-400 bg-sandWarm dark:bg-slate-800 shadow-md"
                        : "border-stone-200 dark:border-slate-800 hover:border-stone-400 bg-white dark:bg-slate-900/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-6 h-6 rounded-full border border-black/15"
                          style={{ background: t.primary }}
                        />
                        <span
                          className="w-6 h-6 rounded-full border border-black/15"
                          style={{ background: t.primary2 }}
                        />
                        <span
                          className="w-6 h-6 rounded-full border border-black/15"
                          style={{ background: t.accentBright }}
                        />
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          active
                            ? "theme-primary-bg text-white"
                            : "bg-stone-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        {active ? "✓ Aktif Dipakai" : "Gunakan Tema"}
                      </span>
                    </div>
                    <h4 className="font-heading font-bold text-base text-slate-900 dark:text-white">
                      {t.name}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {t.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-slate-800 shadow-2xs">
            <span className="text-xs font-bold uppercase tracking-wider theme-accent-text">
              Identitas Visual
            </span>
            <h3 className="font-heading font-bold text-xl text-slate-900 dark:text-white mt-0.5 mb-5">
              Ubah Logo Web (Pilihan Simbol atau Upload Gambar)
            </h3>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(
                  {
                    action: "save-logo",
                    mode: logoMode,
                    presetId: logoPresetId,
                    customDataUrl: logoCustomUrl,
                    customName: logoCustomName,
                    showLogo: logoShow,
                  },
                  "Pengaturan logo berhasil disimpan!",
                );
              }}
              className="space-y-5 text-sm"
            >
              <label className="flex items-center justify-between p-4 rounded-2xl bg-sandWarm dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 cursor-pointer">
                <div>
                  <span className="font-bold text-xs block">Tampilkan Ikon Logo di Header</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Aktifkan atau sembunyikan kotak logo di samping nama web.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={logoShow}
                  onChange={(e) => setLogoShow(e.target.checked)}
                  className="w-4 h-4 rounded"
                />
              </label>

              <div>
                <span className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-2">
                  Pilihan Logo Bawaan
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {Object.values(LOGO_PRESETS).map((lp) => {
                    const checked = logoMode === "preset" && logoPresetId === lp.id;
                    return (
                      <label
                        key={lp.id}
                        className={`cursor-pointer p-3.5 rounded-2xl border-2 flex flex-col items-center text-center gap-2 transition ${
                          checked
                            ? "border-emerald-700 dark:border-amber-400 bg-sandWarm dark:bg-slate-800"
                            : "border-stone-200 dark:border-slate-800"
                        }`}
                      >
                        <input
                          type="radio"
                          name="logo_mode_choice"
                          checked={checked}
                          onChange={() => {
                            setLogoMode("preset");
                            setLogoPresetId(lp.id);
                          }}
                          className="sr-only"
                        />
                        <div className="w-11 h-11 rounded-2xl theme-primary-bg text-amber-200 flex items-center justify-center shadow-xs">
                          <span
                            className={
                              lp.isArabic
                                ? "font-arabic text-2xl pt-1"
                                : "font-heading font-extrabold text-sm"
                            }
                          >
                            {lp.glyph}
                          </span>
                        </div>
                        <span className="text-[11px] font-bold leading-tight">{lp.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-sandWarm dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 space-y-3">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="radio"
                    name="logo_mode_choice"
                    checked={logoMode === "custom"}
                    onChange={() => setLogoMode("custom")}
                  />
                  <span>Atau Upload Gambar Logo Sendiri (PNG / JPG / WEBP)</span>
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCustomLogoFile}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-xs"
                />
                {logoCustomUrl && (
                  <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={logoCustomUrl}
                      alt="Preview Logo"
                      className="w-12 h-12 object-contain rounded-lg"
                    />
                    <span className="text-xs font-bold truncate">
                      {logoCustomName || "Logo Kustom Tersimpan"}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-3 rounded-2xl theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-xs sm:text-sm shadow-sm"
                >
                  Simpan Pengaturan Logo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 7: NAMA WEB, PROGRAM & TARIF */}
      {activeTab === "pengaturan" && isSuperAdmin && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-slate-800 shadow-2xs">
            <span className="text-xs font-bold uppercase tracking-wider theme-accent-text">
              Identitas Utama Lembaga
            </span>
            <h3 className="font-heading font-bold text-xl text-slate-900 dark:text-white mt-0.5 mb-4">
              Ubah Nama Besar Web, WhatsApp Pengelola &amp; Honor Bulanan
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(
                  {
                    action: "save-brand-settings",
                    name: brandName.trim(),
                    tagline: brandTagline.trim(),
                    whatsapp: brandWa.trim(),
                    areaOffline: areaOffline.trim(),
                    honorPerSantriBulan: honorSetting,
                    reminderDayStart: reminderDay,
                  },
                  "Identitas lembaga dan pengaturan honor diperbarui!",
                );
              }}
              className="grid sm:grid-cols-3 gap-4 text-sm"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Besar Web *
                </label>
                <input
                  type="text"
                  required
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-heading font-extrabold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  WhatsApp Pengelola Resmi *
                </label>
                <input
                  type="text"
                  required
                  value={brandWa}
                  onChange={(e) => setBrandWa(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Honor Pengajar / Santri / Bulan (Rp) *
                </label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  required
                  value={honorSetting}
                  onChange={(e) => setHonorSetting(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-heading font-extrabold"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tagline Web *
                </label>
                <input
                  type="text"
                  required
                  value={brandTagline}
                  onChange={(e) => setBrandTagline(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tgl Pengingat WA Awal Bulan *
                </label>
                <input
                  type="number"
                  min={1}
                  max={28}
                  required
                  value={reminderDay}
                  onChange={(e) => setReminderDay(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-bold"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Wilayah Layanan Offline (Tatap Muka) *
                </label>
                <input
                  type="text"
                  required
                  value={areaOffline}
                  onChange={(e) => setAreaOffline(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
                />
              </div>
              <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2 pt-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Mengubah Nama Besar Web otomatis memperbarui header, judul halaman, dan domain
                  email baru.
                </span>
                <button
                  type="submit"
                  className="px-6 py-3 rounded-2xl theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-xs sm:text-sm"
                >
                  Simpan Nama Web &amp; Honor
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-slate-800 shadow-2xs">
            <div className="mb-6">
              <span className="text-xs font-bold uppercase tracking-wider theme-accent-text">
                Kustomisasi Program
              </span>
              <h3 className="font-heading font-bold text-xl text-slate-900 dark:text-white mt-0.5">
                Ubah Nama Program, Indikator &amp; Tarif Iuran Bulanan
              </h3>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(
                  {
                    action: "save-programs",
                    syncUnpaid,
                    programs: progDrafts.map((p) => ({
                      id: p.id,
                      name: p.name,
                      monthlyFee: p.monthlyFee,
                      description: p.description,
                      indicators: p.indicators,
                    })),
                  },
                  "Nama program dan nominal iuran bulanan berhasil diperbarui!",
                );
              }}
              className="space-y-6"
            >
              <div className="grid md:grid-cols-2 gap-5">
                {progDrafts.map((prog, idx) => (
                  <div
                    key={prog.id}
                    className="p-5 rounded-2xl bg-sandWarm dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full theme-primary-bg text-white text-[11px] font-bold">
                        Program 0{idx + 1}
                      </span>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Nama Program *
                      </label>
                      <input
                        type="text"
                        required
                        value={prog.name}
                        onChange={(e) =>
                          setProgDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, name: e.target.value } : item,
                            ),
                          )
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Tarif Iuran Per Bulan (Rp) *
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        required
                        value={prog.monthlyFee}
                        onChange={(e) =>
                          setProgDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, monthlyFee: Number(e.target.value) } : item,
                            ),
                          )
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 font-heading font-extrabold theme-primary-text"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Deskripsi Singkat Program *
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={prog.description}
                        onChange={(e) =>
                          setProgDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, description: e.target.value } : item,
                            ),
                          )
                        }
                        className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-2xl bg-goldSoft/80 dark:bg-amber-950/50 border border-amber-300/70 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="flex items-center gap-2.5 text-xs font-semibold text-amber-950 dark:text-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncUnpaid}
                    onChange={(e) => setSyncUnpaid(e.target.checked)}
                    className="w-4 h-4 rounded"
                  />
                  <span>
                    Terapkan nominal tarif baru ke tagihan santri bulan ini yang masih berstatus{" "}
                    <strong>Belum Bayar</strong>
                  </span>
                </label>
                <button
                  type="submit"
                  className="px-6 py-3 rounded-2xl theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-xs sm:text-sm shadow-sm transition shrink-0"
                >
                  Simpan Perubahan Program &amp; Iuran
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-slate-800 shadow-2xs">
            <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white mb-4">
              Pengaturan 4 Link Grup WA Terpisah
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(
                  {
                    action: "save-wa-groups",
                    santriPutra: wgSantriPutra,
                    santriPutri: wgSantriPutri,
                    pengajarPutra: wgPengajarPutra,
                    pengajarPutri: wgPengajarPutri,
                  },
                  "Keempat link Grup WA terpisah berhasil diperbarui!",
                );
              }}
              className="grid sm:grid-cols-2 gap-4 text-sm"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Grup WA Santri Putra *
                </label>
                <input
                  type="url"
                  required
                  value={wgSantriPutra}
                  onChange={(e) => setWgSantriPutra(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Grup WA Santri Putri *
                </label>
                <input
                  type="url"
                  required
                  value={wgSantriPutri}
                  onChange={(e) => setWgSantriPutri(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Grup WA Pengajar Putra (Ustadz) *
                </label>
                <input
                  type="url"
                  required
                  value={wgPengajarPutra}
                  onChange={(e) => setWgPengajarPutra(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Grup WA Pengajar Putri (Ustadzah) *
                </label>
                <input
                  type="url"
                  required
                  value={wgPengajarPutri}
                  onChange={(e) => setWgPengajarPutri(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold"
                >
                  Simpan Link Grup WA
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALS */}
      {/* 1. Add/Edit Santri Modal */}
      <PortalModal
        open={santriModalOpen}
        onOpenChange={setSantriModalOpen}
        title={
          editingSantriId ? `Edit Santri: ${sName}` : "Tambah Santri Baru (Admin)"
        }
      >
        <form onSubmit={handleSaveSantri} className="space-y-4 text-sm">
          {editingStudentObj && (
            <div className="p-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs flex flex-wrap gap-3 justify-between">
              <span>
                Username: <strong>{editingStudentObj.username}</strong>
              </span>
              <span>
                Password saat ini:{" "}
                <strong>{editingStudentObj.currentPassword || "Terenkripsi"}</strong>
              </span>
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Nama Santri *</label>
              <input
                type="text"
                required
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Gender *</label>
              <select
                value={sGender}
                onChange={(e) => {
                  setSGender(e.target.value as UiGender);
                  setSTeacherId("");
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-bold"
              >
                <option value="Putra">Putra (Ustadz)</option>
                <option value="Putri">Putri (Ustadzah)</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Penempatan Pengajar (Admin)</label>
              <select
                value={sTeacherId}
                onChange={(e) => setSTeacherId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl theme-soft-badge border font-semibold"
              >
                <option value="">-- Menunggu Penempatan Admin --</option>
                {genderTeachersForModal.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.gender === "Putra" ? "Ustadz" : "Ustadzah"})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Program Ngaji *</label>
              <select
                value={sProgramId}
                onChange={(e) => setSProgramId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
              >
                {data.programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({money(p.monthlyFee)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Mode Belajar *</label>
              <select
                value={sMode}
                onChange={(e) => setSMode(e.target.value as "Online" | "Offline")}
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-semibold"
              >
                <option value="Online">Online (Link Kelas)</option>
                <option value="Offline">Offline (Tatap Muka)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Jadwal Belajar *</label>
              <input
                type="text"
                required
                value={sSchedule}
                onChange={(e) => setSSchedule(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">No. WhatsApp</label>
              <input
                type="text"
                value={sWhatsapp}
                onChange={(e) => setSWhatsapp(e.target.value)}
                placeholder="0812..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Domisili</label>
              <input
                type="text"
                value={sDomicile}
                onChange={(e) => setSDomicile(e.target.value)}
                placeholder="Kota/Kecamatan"
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
              />
            </div>
          </div>

          {sMode === "Online" && (
            <div className="bg-sandWarm dark:bg-slate-800/80 p-3.5 rounded-2xl border border-stone-200 dark:border-slate-700 space-y-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">Platform Kelas Online</label>
                <select
                  value={sPlatform}
                  onChange={(e) => setSPlatform(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-xs font-semibold"
                >
                  <option value="Google Meet">Google Meet</option>
                  <option value="Zoom">Zoom</option>
                  <option value="WhatsApp Video Call">WhatsApp Video Call</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Link Ruang Belajar</label>
                <input
                  type="text"
                  value={sLink}
                  onChange={(e) => setSLink(e.target.value)}
                  placeholder="Otomatis terisi jika dikosongkan"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-xs"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold mb-1">
              {editingSantriId ? "Ubah Password (Opsional — Min. 5 Karakter)" : "Password Awal (Opsional — Min. 5 Karakter)"}
            </label>
            <PasswordInput
              minLength={5}
              maxLength={72}
              autoComplete="new-password"
              value={sPassword}
              onChange={(e) => setSPassword(e.target.value)}
              placeholder={
                editingSantriId
                  ? "Kosongkan jika tidak ingin mengubah password"
                  : "Kosongkan untuk password otomatis"
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
            />
          </div>

          <div className="pt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSantriModalOpen(false)}
              className="px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busyAction}
              className="px-5 py-2.5 rounded-xl theme-primary-bg text-white text-xs font-bold"
            >
              Simpan Data Santri
            </button>
          </div>
        </form>
      </PortalModal>

      {/* 2. Preview / Verify BSI Proof Modal */}
      <PortalModal
        open={Boolean(previewInvoice)}
        onOpenChange={(open) => {
          if (!open) setPreviewInvoice(null);
        }}
        title={
          previewInvoice
            ? `Bukti Transfer BSI — ${previewInvoice.studentName || "Santri"}`
            : ""
        }
      >
        {previewInvoice && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-2xl bg-sandWarm dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs space-y-1">
              <p>
                <strong>Bulan Tagihan:</strong> {previewInvoice.periodLabel} —{" "}
                <span className="theme-primary-text font-bold">
                  {money(previewInvoice.amount)}
                </span>
              </p>
              <p>
                <strong>Nama Pengirim:</strong> {previewInvoice.senderName || "-"}
              </p>
              <p>
                <strong>Waktu Upload:</strong> {previewInvoice.proofUploadedAt || "-"}
              </p>
              <p>
                <strong>Catatan:</strong> {previewInvoice.paymentNote || "-"}
              </p>
            </div>
            {previewInvoice.proofDataUrl && (
              <div className="rounded-2xl overflow-hidden border border-stone-300 dark:border-slate-700 bg-stone-100 dark:bg-slate-800 p-3 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewInvoice.proofDataUrl}
                  alt="Bukti Transfer"
                  className="max-h-96 mx-auto rounded-xl object-contain"
                />
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-stone-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setPreviewInvoice(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                Tutup
              </button>
              {previewInvoice.statusLabel !== "Lunas" && (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      await runAction(
                        { action: "reject-iuran", invoiceId: previewInvoice.id },
                        "Bukti TF ditolak & santri diminta upload ulang.",
                      );
                      setPreviewInvoice(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
                  >
                    ✕ Tolak / Minta Ulang
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await runAction(
                        { action: "verify-iuran", invoiceId: previewInvoice.id },
                        "Iuran BSI berhasil diverifikasi LUNAS!",
                      );
                      setPreviewInvoice(null);
                    }}
                    className="px-5 py-2 rounded-xl theme-primary-bg text-white text-xs font-bold"
                  >
                    ✓ Verifikasi Lunas
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </PortalModal>

      {/* 3. Edit Rekening BSI Modal */}
      <PortalModal
        open={bsiModalOpen}
        onOpenChange={setBsiModalOpen}
        title="Pengaturan Rekening Khusus Bank BSI"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await runAction(
              {
                action: "save-bsi",
                bankName: bsiBank.trim(),
                bankCode: bsiCode.trim(),
                accountNumber: bsiRek.trim(),
                accountHolder: bsiHolder.trim(),
              },
              "Rekening BSI diperbarui!",
            );
            setBsiModalOpen(false);
          }}
          className="space-y-4 text-sm"
        >
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">Nama Bank *</label>
              <input
                type="text"
                required
                value={bsiBank}
                onChange={(e) => setBsiBank(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Kode Bank *</label>
              <input
                type="text"
                required
                value={bsiCode}
                onChange={(e) => setBsiCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Nomor Rekening BSI *</label>
            <input
              type="text"
              required
              value={bsiRek}
              onChange={(e) => setBsiRek(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Atas Nama *</label>
            <input
              type="text"
              required
              value={bsiHolder}
              onChange={(e) => setBsiHolder(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBsiModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl theme-primary-bg text-white text-xs font-bold"
            >
              Simpan Rekening BSI
            </button>
          </div>
        </form>
      </PortalModal>

      {/* 4. WA Reminder Modal */}
      <PortalModal
        open={waModalOpen}
        onOpenChange={setWaModalOpen}
        title="Pengingat Iuran Bulanan WhatsApp (Grup Putra/Putri & Personal)"
      >
        <div className="space-y-5 text-sm">
          <div className="p-3.5 rounded-2xl theme-soft-badge border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <strong>Jadwal Otomatis Awal Bulan:</strong> Setiap tanggal{" "}
              <strong>{data.settings.reminderDayStart}</strong> tiap bulan sistem siap mengingatkan
              iuran bulan <strong>{data.currentPeriodLabel}</strong>.
            </div>
            <span className="px-2.5 py-1 rounded-full theme-primary-bg text-white font-bold shrink-0">
              Aktif Awal Bulan
            </span>
          </div>

          <div>
            <span className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-2">
              1. Pengingat Umum Grup Terpisah (Putra vs Putri)
            </span>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800">
                <span className="text-xs font-bold text-sky-950 dark:text-sky-200 block mb-1">
                  Grup WA Santri Putra
                </span>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mb-3">
                  Pesan otomatis khusus daftar tagihan santri Putra + rek. BSI.
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(groupPutraMsg)}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() =>
                      runAction({
                        action: "log-wa-reminder",
                        kind: "Grup Santri Putra",
                        target: "Seluruh Santri Putra",
                        summary: `Kirim pengingat grup Putra (${data.currentPeriodLabel})`,
                      }).catch(() => {})
                    }
                    className="px-3 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold"
                  >
                    Buka WA Grup Putra ↗
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      copyTextWithToast(groupPutraMsg, "Pesan Grup Santri Putra disalin!")
                    }
                    className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-sky-300 dark:border-sky-700 text-sky-900 dark:text-sky-200 text-xs font-bold"
                  >
                    Salin Teks
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-pink-50 dark:bg-pink-950/50 border border-pink-200 dark:border-pink-800">
                <span className="text-xs font-bold text-pink-950 dark:text-pink-200 block mb-1">
                  Grup WA Santri Putri
                </span>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mb-3">
                  Pesan otomatis khusus daftar tagihan santri Putri + rek. BSI.
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(groupPutriMsg)}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() =>
                      runAction({
                        action: "log-wa-reminder",
                        kind: "Grup Santri Putri",
                        target: "Seluruh Santri Putri",
                        summary: `Kirim pengingat grup Putri (${data.currentPeriodLabel})`,
                      }).catch(() => {})
                    }
                    className="px-3 py-2 rounded-xl bg-pink-700 hover:bg-pink-800 text-white text-xs font-bold"
                  >
                    Buka WA Grup Putri ↗
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      copyTextWithToast(groupPutriMsg, "Pesan Grup Santri Putri disalin!")
                    }
                    className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-pink-300 dark:border-pink-700 text-pink-900 dark:text-pink-200 text-xs font-bold"
                  >
                    Salin Teks
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-2">
              2. Kirim Langsung ke Nomor WA Pribadi Wali / Santri ({unpaidTargetStudents.length})
            </span>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {unpaidTargetStudents.length === 0 ? (
                <div className="p-4 rounded-2xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs text-slate-500 text-center">
                  Semua santri bulan {data.currentPeriodLabel} sudah lunas.
                </div>
              ) : (
                unpaidTargetStudents.map((s) => {
                  const bill = currentMonthBills.find((b) => b.studentId === s.id)!;
                  const waDigits = normalizeWaDigits(s.whatsapp);
                  const msg = buildPersonalBsiReminderMessage({
                    brandName: data.settings.name,
                    studentName: s.name,
                    guardianName: s.guardianName,
                    programName: s.programName,
                    mode: s.learningMode,
                    periodLabel: bill.periodLabel,
                    amount: bill.amount,
                    statusLabel: bill.statusLabel,
                    bsi: data.bsi,
                  });
                  const directUrl = waDigits
                    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`
                    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
                  return (
                    <div
                      key={s.id}
                      className="p-3.5 rounded-2xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-slate-900 dark:text-white block">
                          {s.name} ({s.gender}) • {money(bill.amount)}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                          WA: {s.whatsapp || "Belum diisi"} • Status:{" "}
                          <strong>{bill.statusLabel}</strong>
                        </span>
                      </div>
                      <a
                        href={directUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() =>
                          runAction({
                            action: "log-wa-reminder",
                            kind: "WA Pribadi Wali/Santri",
                            target: s.name,
                            summary: `Pengingat iuran ${data.currentPeriodLabel}`,
                            invoiceId: bill.id,
                          }).catch(() => {})
                        }
                        className="px-3.5 py-2 rounded-xl theme-primary-bg text-white text-xs font-bold shrink-0"
                      >
                        Kirim WA ↗
                      </a>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </PortalModal>

      {/* 5. Pay Teacher & Upload Salary Proof Modal */}
      <PortalModal
        open={Boolean(payTeacher)}
        onOpenChange={(open) => {
          if (!open) setPayTeacher(null);
        }}
        title={payTeacher ? `Penggajian & Bukti Transfer — ${payTeacher.name}` : ""}
      >
        {payTeacher && (
          <form onSubmit={handlePayTeacherSubmit} className="space-y-4 text-sm">
            <div className="p-4 rounded-2xl bg-sandWarm dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs space-y-1">
              <p>
                <strong>Rekening Tujuan Pengajar:</strong> {payTeacher.bankName || "-"} •{" "}
                <span className="font-mono font-bold theme-primary-text">
                  {payTeacher.bankAccountNumber || "Belum diisi"}
                </span>{" "}
                a.n. {payTeacher.bankAccountHolder || "-"}
              </p>
              <p>
                <strong>Perhitungan Otomatis:</strong> {payTeacher.binaanCount} santri ×{" "}
                {money(payTeacher.salary.ratePerStudent)} ={" "}
                <strong className="theme-primary-text">
                  {money(payTeacher.salary.baseSalary)}
                </strong>
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Status Penggajian *</label>
                <select
                  value={payStatus}
                  onChange={(e) =>
                    setPayStatus(e.target.value as "SUDAH_DIGAJI" | "BELUM_DIGAJI")
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-bold"
                >
                  <option value="SUDAH_DIGAJI">Sudah Digaji</option>
                  <option value="BELUM_DIGAJI">Belum Digaji</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Bonus / Tambahan (Rp)</label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={payBonus}
                  onChange={(e) => setPayBonus(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-bold"
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Tanggal Transfer Gaji</label>
                <input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Catatan Bendahara</label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder={`Gaji ${data.currentPeriodLabel}`}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                Upload Bukti Transfer Gaji ke Pengajar
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handlePayTeacherFile}
                className="w-full px-3 py-2 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
              />
              {payProofUrl && (
                <div className="mt-2.5 p-2.5 rounded-xl theme-soft-badge border flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={payProofUrl}
                    alt="Bukti Gaji"
                    className="w-20 h-20 object-cover rounded-lg border border-stone-300"
                  />
                  <span className="font-bold text-xs truncate">{payProofName || "Bukti siap"}</span>
                </div>
              )}
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayTeacher(null)}
                className="px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busyAction}
                className="px-5 py-2.5 rounded-xl theme-primary-bg text-white text-xs font-bold"
              >
                Simpan Status &amp; Bukti Gaji
              </button>
            </div>
          </form>
        )}
      </PortalModal>

      {/* 6. Preview Salary Proof Modal */}
      <PortalModal
        open={Boolean(previewSalaryTeacher)}
        onOpenChange={(open) => {
          if (!open) setPreviewSalaryTeacher(null);
        }}
        title={
          previewSalaryTeacher
            ? `Bukti Transfer Gaji — ${previewSalaryTeacher.name}`
            : ""
        }
      >
        {previewSalaryTeacher && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-2xl bg-sandWarm dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs space-y-1">
              <p>
                <strong>Periode:</strong> {data.currentPeriodLabel} • Status:{" "}
                <strong className="theme-primary-text">
                  {previewSalaryTeacher.salary.statusLabel}
                </strong>
              </p>
              <p>
                <strong>Total Diterima:</strong>{" "}
                <span className="font-bold theme-primary-text">
                  {money(previewSalaryTeacher.salary.totalSalary)}
                </span>{" "}
                ({previewSalaryTeacher.binaanCount} santri ×{" "}
                {money(previewSalaryTeacher.salary.ratePerStudent)})
              </p>
              <p>
                <strong>Tanggal Transfer:</strong>{" "}
                {previewSalaryTeacher.salary.paidDate || "-"}{" "}
                {previewSalaryTeacher.salary.proofUploadedAt
                  ? `(${previewSalaryTeacher.salary.proofUploadedAt})`
                  : ""}
              </p>
              <p>
                <strong>Catatan Admin:</strong> {previewSalaryTeacher.salary.adminNote || "-"}
              </p>
            </div>
            {previewSalaryTeacher.salary.proofDataUrl && (
              <div className="rounded-2xl overflow-hidden border border-stone-300 dark:border-slate-700 bg-stone-100 dark:bg-slate-800 p-3 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewSalaryTeacher.salary.proofDataUrl}
                  alt="Bukti Transfer Gaji"
                  className="max-h-96 mx-auto rounded-xl object-contain"
                />
              </div>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewSalaryTeacher(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </PortalModal>

      {/* 7. Create Invite Code Modal */}
      <PortalModal
        open={inviteModalOpen}
        onOpenChange={setInviteModalOpen}
        title="Buat Kode Undangan Pengajar Baru"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await runAction(
              { action: "create-invite", label: invLabel.trim(), genderTarget: invGender },
              "Kode undangan berhasil dibuat!",
            );
            setInviteModalOpen(false);
          }}
          className="space-y-4 text-sm"
        >
          <div>
            <label className="block text-xs font-bold mb-1">Label Undangan *</label>
            <input
              type="text"
              required
              value={invLabel}
              onChange={(e) => setInvLabel(e.target.value)}
              placeholder="Contoh: Undangan Ustadz Tahfidz Baru"
              className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Target Gender Pengajar *</label>
            <select
              value={invGender}
              onChange={(e) => setInvGender(e.target.value as UiGender)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-bold"
            >
              <option value="Putra">Ustadz (Putra)</option>
              <option value="Putri">Ustadzah (Putri)</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInviteModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl theme-primary-bg text-white text-xs font-bold"
            >
              Buat Kode Undangan
            </button>
          </div>
        </form>
      </PortalModal>

      {/* 8. Add Teacher Modal */}
      <PortalModal
        open={addTeacherOpen}
        onOpenChange={setAddTeacherOpen}
        title="Daftarkan Pengajar Baru (Akun Otomatis)"
      >
        <form onSubmit={handleCreateTeacherSubmit} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-bold mb-1">Nama Lengkap &amp; Gelar *</label>
            <input
              type="text"
              required
              value={tName}
              onChange={(e) => setTName(e.target.value)}
              placeholder="Contoh: Ustadz Luqman Hakim"
              className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Gender Pengajar *</label>
              <select
                value={tGender}
                onChange={(e) => setTGender(e.target.value as UiGender)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-bold"
              >
                <option value="Putra">Ustadz (Khusus Santri Putra)</option>
                <option value="Putri">Ustadzah (Khusus Santri Putri)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">No. WhatsApp *</label>
              <input
                type="text"
                required
                value={tPhone}
                onChange={(e) => setTPhone(e.target.value)}
                placeholder="0812-xxxx-xxxx"
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Bank Rekening *</label>
              <input
                type="text"
                required
                value={tBank}
                onChange={(e) => setTBank(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">No. Rekening *</label>
              <input
                type="text"
                required
                value={tRek}
                onChange={(e) => setTRek(e.target.value)}
                placeholder="7123456789"
                className="w-full px-3 py-2 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Atas Nama *</label>
              <input
                type="text"
                required
                value={tHolder}
                onChange={(e) => setTHolder(e.target.value)}
                placeholder="Nama penerima"
                className="w-full px-3 py-2 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">
              Password Awal (Opsional — Min. 5 Karakter)
            </label>
            <PasswordInput
              minLength={5}
              maxLength={72}
              autoComplete="new-password"
              value={tPass}
              onChange={(e) => setTPass(e.target.value)}
              placeholder="Kosongkan agar dibuat otomatis"
              className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddTeacherOpen(false)}
              className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busyAction}
              className="px-5 py-2 rounded-xl theme-primary-bg text-white text-xs font-bold"
            >
              Daftarkan Pengajar
            </button>
          </div>
        </form>
      </PortalModal>

      {/* 9. Created Teacher Credentials & WA Groups Modal */}
      <PortalModal
        open={Boolean(createdTeacherInfo)}
        onOpenChange={(open) => {
          if (!open) setCreatedTeacherInfo(null);
        }}
        title="Pendaftaran Pengajar Berhasil — Akun Otomatis & Grup WA"
      >
        {createdTeacherInfo && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-2xl theme-soft-badge border">
              <p className="font-bold text-base">Ahlan wa Sahlan, {createdTeacherInfo.name}!</p>
              <div className="mt-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-xs space-y-1">
                <div>
                  Email Otomatis:{" "}
                  <strong className="font-mono">{createdTeacherInfo.email}</strong>
                </div>
                <div>
                  Password:{" "}
                  <strong className="font-mono">{createdTeacherInfo.password}</strong>
                </div>
              </div>
            </div>
            <div className="space-y-2.5">
              <a
                href={createdTeacherInfo.waGroupPengajar}
                target="_blank"
                rel="noreferrer"
                className="block p-3.5 rounded-2xl theme-primary-bg text-white font-bold text-xs sm:text-sm"
              >
                1. Grup WA Pengajar {createdTeacherInfo.gender} ↗
              </a>
              <a
                href={createdTeacherInfo.waGroupSantri}
                target="_blank"
                rel="noreferrer"
                className={`block p-3.5 rounded-2xl ${
                  createdTeacherInfo.gender === "Putra" ? "bg-sky-700" : "bg-pink-700"
                } text-white font-bold text-xs sm:text-sm`}
              >
                2. Grup WA Santri {createdTeacherInfo.gender} ↗
              </a>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setCreatedTeacherInfo(null)}
                className="px-5 py-2.5 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </PortalModal>
    </div>
  );
}
