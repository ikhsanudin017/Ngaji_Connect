"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { AdminFinanceOverview, AdminProgramTools, AdminFeeModal, AdminScheduleReminders, AdminPayrollHistory } from "./admin-tools";
import { Eye, EyeOff, Users, WalletCards, CircleDollarSign, GraduationCap, BookOpen, Palette, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { jakartaDate, money } from "@/lib/domain";
import { api } from "@/lib/client";
import {
  buildGroupBsiReminderMessage,
  buildPersonalBsiReminderMessage,
  LOGO_PRESETS,
  normalizeWaDigits,
  studentMapsHref,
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
  const [studentSearch, setStudentSearch] = useState("");
  const [studentPlacement, setStudentPlacement] = useState("all");
  const [studentGender, setStudentGender] = useState("all");
  const [invoicePeriod, setInvoicePeriod] = useState(data.currentPeriod);
  const [invoiceStatus, setInvoiceStatus] = useState("all");
  const [teacherSearch, setTeacherSearch] = useState("");
  const [payPeriod, setPayPeriod] = useState(data.currentPeriod);
  const [feeStudent, setFeeStudent] = useState<AdminStudentRow | null>(null);
  const [sFrequency, setSFrequency] = useState(2);
  const [sDays, setSDays] = useState<number[]>([]);
  const [sTime, setSTime] = useState("");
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
  const [sHomeAddress, setSHomeAddress] = useState("");
  const [sMapsUrl, setSMapsUrl] = useState("");
  const [sPassword, setSPassword] = useState("");

  // Invoice Proof & Edit BSI Modals
  const [previewInvoice, setPreviewInvoice] = useState<PortalInvoiceRow | null>(null);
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
  const [programSource, setProgramSource] = useState(data.programs);
  if (programSource !== data.programs) { setProgramSource(data.programs); setProgDrafts(data.programs); }
  const [syncUnpaid, setSyncUnpaid] = useState(true);

  const [wgSantriPutra, setWgSantriPutra] = useState(data.settings.waGroups.santriPutra);
  const [wgSantriPutri, setWgSantriPutri] = useState(data.settings.waGroups.santriPutri);
  const [wgPengajarPutra, setWgPengajarPutra] = useState(
    data.settings.waGroups.pengajarPutra,
  );
  const [wgPengajarPutri, setWgPengajarPutri] = useState(
    data.settings.waGroups.pengajarPutri,
  );

  const currentRecap = admin.financeRecap.periods.find(p=>p.period===data.currentPeriod);
  const filteredStudents = admin.students.filter(s => `${s.name} ${s.email} ${s.studentCode} ${s.username}`.toLowerCase().includes(studentSearch.toLowerCase()) && (studentPlacement === "all" || (studentPlacement === "unassigned" ? !s.teacherId : !!s.teacherId)) && (studentGender === "all" || s.gender === studentGender));
  const filteredInvoices = admin.invoices.filter(i=>(!invoicePeriod || i.period === invoicePeriod) && (invoiceStatus === "all" || i.statusLabel === invoiceStatus));
  const filteredTeachers = admin.teachers.filter(t=>`${t.name} ${t.email} ${t.teacherCode}`.toLowerCase().includes(teacherSearch.toLowerCase()));
  const payrollTeachers = filteredTeachers.map(t => {
    const saved = admin.payrollHistory.find(p => p.teacherId === t.id && p.period === payPeriod);
    return {...t, binaanCount: saved?.binaanCount ?? t.binaanCount, salary: saved ? {...saved} : {...t.salary, status:"BELUM_DIGAJI", statusLabel:"Belum Digaji", period:payPeriod, bonusAmount:0, paidDate:"", proofDataUrl:"", proofFileName:"", adminNote:"", ratePerStudent:data.settings.honorPerSantriBulan, baseSalary:t.binaanCount*data.settings.honorPerSantriBulan, totalSalary:t.binaanCount*data.settings.honorPerSantriBulan}};
  });
  const navigation = [
    ...(isSuperAdmin ? [{id:"santri" as AdminTab,label:"Santri",icon:Users}] : []),
    {id:"bendahara" as AdminTab,label:"Keuangan",icon:WalletCards},
    {id:"gaji_pengajar" as AdminTab,label:"Gaji Pengajar",icon:CircleDollarSign},
    ...(isSuperAdmin ? [{id:"pengajar" as AdminTab,label:"Pengajar",icon:GraduationCap},{id:"rapor" as AdminTab,label:"Rapor",icon:BookOpen},{id:"logo_tema" as AdminTab,label:"Tema & Logo",icon:Palette},{id:"pengaturan" as AdminTab,label:"Program & pengaturan",icon:Settings2}] : [])
  ];
  const totalSantri = admin.students.length;
  const waitingPlacement = admin.students.filter((s) => !s.teacherId).length;
  const currentMonthBills = admin.invoices.filter((i) => i.period === data.currentPeriod);
  const paidIncome = currentRecap?.totalIncome ?? 0;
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
    setSFrequency(2); setSDays([]); setSTime("");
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
    setSHomeAddress("");
    setSMapsUrl("");
    setSPassword("");
    setSantriModalOpen(true);
  }

  function openEditSantri(s: AdminStudentRow) {
    setSFrequency(s.meetingsPerWeek); setSDays(s.scheduleDays); setSTime(s.scheduleTime);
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
    setSHomeAddress(s.homeAddress || "");
    setSMapsUrl(s.mapsUrl || "");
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
        meetingsPerWeek: sFrequency, scheduleDays: sDays, scheduleTime: sTime,
        onlinePlatform: sMode === "Online" ? sPlatform : "",
        learningLink: sMode === "Online" ? sLink.trim() : "",
        whatsapp: sWhatsapp.trim(),
        domicile: sDomicile.trim(),
        homeAddress: sMode === "Offline" ? sHomeAddress.trim() : "",
        mapsUrl: sMode === "Offline" ? sMapsUrl.trim() : "",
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
    const saved = admin.payrollHistory.find(p => p.teacherId === t.id && p.period === payPeriod);
    t = { ...t, salary: saved ? { ...saved } : { ...t.salary, status: "BELUM_DIGAJI", statusLabel: "Belum digaji", bonusAmount: 0, paidDate: "", adminNote: "", proofFileName: "", proofDataUrl: "", ratePerStudent: data.settings.honorPerSantriBulan, baseSalary: t.binaanCount * data.settings.honorPerSantriBulan, totalSalary: t.binaanCount * data.settings.honorPerSantriBulan } };
    t = {...t, binaanCount: admin.teachers.find(p=>p.id===t.id)?.binaanCount ?? t.binaanCount};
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
        period: payPeriod,
        ratePerStudent: payTeacher.salary.ratePerStudent,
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
    <div className="admin-portal max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-8">
      <header className="admin-command">
        <div><p className="text-xs font-semibold theme-primary-text">{isSuperAdmin ? "Administrator Utama" : "Bendahara"} · {data.currentPeriodLabel}</p><h1 className="font-heading font-bold text-xl sm:text-2xl mt-1">Operasional lembaga</h1></div>
        <div className="admin-command-actions"><motion.button whileTap={{ scale: 0.98 }} onClick={() => setWaModalOpen(true)}>Pengingat WA ({unpaidCount})</motion.button>{isSuperAdmin && <motion.button whileTap={{ scale: 0.98 }} className="theme-primary-bg text-white border-transparent" onClick={openAddSantri}>+ Santri Baru</motion.button>}</div>
      </header>
      <dl className="admin-metrics">
        <div><dt>Santri aktif</dt><dd>{totalSantri}</dd><p>{waitingPlacement} belum ditempatkan</p></div>
        <div><dt>Pemasukan bulan ini</dt><dd>{money(paidIncome)}</dd><p>{waitingVerifyCount} menunggu verifikasi</p></div>
        <div><dt>Pengeluaran gaji</dt><dd>{money(currentRecap?.totalPayrollExpense ?? 0)}</dd><p>{data.currentPeriodLabel}</p></div>
        <div><dt>Saldo kas bersih</dt><dd>{money(currentRecap?.netCashflow ?? 0)}</dd><p>Pemasukan dikurangi gaji</p></div>
      </dl>
      <div className="admin-workspace">
      <nav className="admin-navigation" aria-label="Navigasi administrasi">
        {navigation.map(({id,label,icon: Icon}) => <motion.button key={id} whileTap={{scale:0.98}} aria-current={activeTab === id ? "page" : undefined} onClick={() => setActiveTab(id)}><Icon size={19} aria-hidden="true"/><span>{label}</span>{activeTab === id && <motion.span className="admin-nav-indicator" layoutId="admin-navigation" transition={{type:"spring",stiffness:420,damping:35}}/>}</motion.button>)}
      </nav>
      <div className="admin-workspace-content" id="admin-panel">
      {/* TAB 1: SANTRI & PENENTUAN PENGAJAR */}
      {activeTab === "santri" && isSuperAdmin && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-stone-200 dark:border-slate-800 shadow-none overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                Daftar Santri &amp; Penempatan Pengajar
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pasangkan Putra dengan Ustadz dan Putri dengan Ustadzah.
              </p>
            </div>
            <Link
              href="/dashboard/santri"
              className="text-xs font-bold theme-primary-text hover:underline shrink-0"
            >
              Impor / Ekspor Lanjutan →
            </Link>
          </div>
          <div className="admin-swipe-hint px-5 py-2 bg-stone-50 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400 sm:hidden border-b border-stone-200 dark:border-slate-800">
            Geser tabel ke samping untuk melihat seluruh kolom →
          </div>
          <div className="admin-filters">
            <label>Cari santri<input type="search" value={studentSearch} onChange={e=>setStudentSearch(e.target.value)} placeholder="Nama, kode, atau email"/></label>
            <label>Penempatan<select value={studentPlacement} onChange={e=>setStudentPlacement(e.target.value)}><option value="all">Semua penempatan</option><option value="unassigned">Belum ditempatkan</option><option value="assigned">Sudah ditempatkan</option></select></label>
            <label>Gender<select value={studentGender} onChange={e=>setStudentGender(e.target.value)}><option value="all">Putra & Putri</option><option>Putra</option><option>Putri</option></select></label>
          </div>
          <div className="overflow-x-auto">
            <table className="admin-responsive-table admin-students w-full min-w-[680px] text-left border-collapse">
              <thead>
                <tr className="bg-sandWarm dark:bg-slate-800/70 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 border-b border-stone-200 dark:border-slate-800">
                  <th className="py-3.5 px-4">Santri &amp; Akun</th>
                  <th className="py-3.5 px-4">Program &amp; Mode</th>
                  <th className="py-3.5 px-4">Tentukan Pengajar (Admin)</th>
                  <th className="py-3.5 px-4">Link Kelas Online</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-slate-800 text-xs sm:text-sm">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Belum ada data santri aktif.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((s) => {
                    const isPutra = s.gender === "Putra";
                    const genderTeachers = admin.teachers.filter((t) => t.gender === s.gender);
                    const revealed = Boolean(revealedIds[s.id]);
                    return (
                      <tr key={s.id} className="hover:bg-stone-50/80 dark:hover:bg-slate-800/40">
                        <td className="py-4 px-4">
                          <div className="font-bold text-slate-900 dark:text-white">{s.name}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span
                              className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                                isPutra
                                  ? "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200"
                                  : "bg-pink-100 text-pink-900 dark:bg-pink-950 dark:text-pink-200"
                              }`}
                            >
                              {s.gender}
                            </span>
                            <span className="text-xs font-mono text-slate-600 dark:text-slate-300">
                              {s.email || s.username}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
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
                          <span className="text-xs text-slate-400 block">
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
                            {s.teacherId && !genderTeachers.some(t=>t.id===s.teacherId) && <option value={s.teacherId} disabled>{admin.teachers.find(t=>t.id===s.teacherId)?.name ?? "Pengajar sebelumnya"} · Periksa penempatan</option>}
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
                                    className="mt-1 text-xs bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-stone-200 dark:hover:bg-slate-700 px-2 py-0.5 rounded"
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
                              <span className="text-xs text-amber-800 dark:text-amber-300">
                                Tentukan pengajar dulu
                              </span>
                            )
                          ) : (
                            <div className="text-xs text-slate-600 dark:text-slate-300 max-w-60">
                              <span className="font-semibold">Offline</span>
                              <span className="block whitespace-normal">{s.homeAddress || s.domicile || "Alamat belum diisi"}</span>
                              {(s.homeAddress || s.mapsUrl) && <a href={studentMapsHref(s.mapsUrl, s.homeAddress || s.domicile)} target="_blank" rel="noopener noreferrer" className="inline-block mt-1 text-blue-700 dark:text-blue-300 underline">Buka di Maps</a>}
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-4 text-right whitespace-nowrap"><div className="inline-flex items-center justify-end gap-1.5">
                          <button type="button" className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800/70 hover:bg-stone-100 dark:hover:bg-slate-800 text-xs font-semibold theme-primary-text transition" onClick={()=>setFeeStudent(s)}>Iuran khusus</button>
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
                          </button></div></td>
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
          <AdminFinanceOverview data={data} onAction={runAction}/>
          <div className="admin-filters"><label>Periode tagihan<input type="month" value={invoicePeriod} onChange={e=>setInvoicePeriod(e.target.value)}/></label><label>Status pembayaran<select value={invoiceStatus} onChange={e=>setInvoiceStatus(e.target.value)}><option value="all">Semua status</option><option>Lunas</option><option>Menunggu Verifikasi</option><option>Belum Bayar</option></select></label><button onClick={()=>{setInvoicePeriod("");setInvoiceStatus("all");}}>Semua periode</button></div>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-stone-200 dark:border-slate-800 shadow-none overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                  Tagihan &amp; Verifikasi Iuran bulanan
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Verifikasi bukti transfer atau kirim pengingat lewat WhatsApp.
                </p>
              </div>
              <button
                type="button"
                disabled={busyAction}
                onClick={() =>
                  runAction(
                    { action: "sync-monthly-invoices", period: invoicePeriod || data.currentPeriod },
                    `Tagihan ${invoicePeriod || data.currentPeriod} disinkronkan!`,
                  )
                }
                className="px-4 py-2 rounded-xl theme-primary-bg text-white text-xs font-bold shrink-0"
              >
                Sinkronkan tagihan {invoicePeriod || data.currentPeriod}
              </button>
            </div>
            <div className="admin-swipe-hint px-5 py-2 bg-stone-50 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400 sm:hidden border-b border-stone-200 dark:border-slate-800">
              Geser tabel ke samping untuk melihat seluruh kolom →
            </div>
            <div className="overflow-x-auto">
              <table className="admin-responsive-table admin-invoices w-full min-w-[680px] text-left border-collapse">
                <thead>
                  <tr className="bg-sandWarm dark:bg-slate-800/70 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 border-b border-stone-200 dark:border-slate-800">
                    <th className="py-3.5 px-4">Santri &amp; WA</th>
                    <th className="py-3.5 px-4">Nominal</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Bukti Transfer</th>
                    <th className="py-3.5 px-4 text-right">Aksi Bendahara &amp; WA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-slate-800 text-xs sm:text-sm">
                  {filteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Belum ada tagihan tercatat.
                      </td>
                    </tr>
                  ) : (
                    filteredInvoices.map((item) => {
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
                              <span className="text-xs font-normal text-slate-500">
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
                            <span className="text-xs text-slate-500">
                              {item.bankName || data.bsi.bankName}
                            </span>
                          </td>
                          <td className="py-4 px-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-bold ${badgeClass}`}
                            >
                              {item.statusLabel}
                            </span>
                            {item.lastReminderSentAt && (
                              <span className="text-xs theme-primary-text block mt-1">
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
                          <td className="py-4 px-4 text-right whitespace-nowrap"><div className="inline-flex items-center justify-end gap-1.5">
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
                                      "Iuran berhasil diverifikasi LUNAS!",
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
                          </div></td>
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
          <div className="admin-filters"><label>Cari pengajar<input type="search" value={teacherSearch} onChange={e=>setTeacherSearch(e.target.value)} placeholder="Nama atau email"/></label><label>Periode gaji<input type="month" required value={payPeriod} onChange={e=>{if(e.target.value)setPayPeriod(e.target.value);}}/></label></div>
          <AdminPayrollHistory data={data} period={payPeriod}/>

          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-stone-200 dark:border-slate-800 shadow-none flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider theme-accent-text">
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

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-stone-200 dark:border-slate-800 shadow-none overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-slate-800">
              <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                Honor &amp; Status Gaji Pengajar ({data.currentPeriodLabel})
              </h3>
            </div>
            <div className="admin-swipe-hint px-5 py-2 bg-stone-50 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400 sm:hidden border-b border-stone-200 dark:border-slate-800">
              Geser tabel ke samping untuk melihat seluruh kolom →
            </div>
            <div className="overflow-x-auto">
              <table className="admin-responsive-table admin-payroll w-full min-w-[680px] text-left border-collapse">
                <thead>
                  <tr className="bg-sandWarm dark:bg-slate-800/70 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 border-b border-stone-200 dark:border-slate-800">
                    <th className="py-3.5 px-4">Pengajar</th>
                    <th className="py-3.5 px-4">Rekening Aktif Pengajar</th>
                    <th className="py-3.5 px-4">Santri × Tarif = Total</th>
                    <th className="py-3.5 px-4">Status Gaji</th>
                    <th className="py-3.5 px-4 text-right">Bukti &amp; Aksi Gaji</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-slate-800 text-xs sm:text-sm">
                  {payrollTeachers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Belum ada pengajar terdaftar.
                      </td>
                    </tr>
                  ) : (
                    payrollTeachers.map((p) => {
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
                              className={`text-xs font-semibold ${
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
                                <span className="text-xs text-slate-500 dark:text-slate-400 block">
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
                              className={`px-2.5 py-1 rounded-full text-xs font-bold ${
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
                                {isPaid ? "Edit / Upload Bukti" : "Bayar Gaji Sekarang"}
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
        <div className="space-y-6"><div className="admin-filters"><label>Cari pengajar<input type="search" value={teacherSearch} onChange={e=>setTeacherSearch(e.target.value)} placeholder="Nama, kode, atau email"/></label></div>
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-stone-200 dark:border-slate-800 shadow-none">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                  Kode Undangan Pengajar
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Bagikan kode ini ke calon Ustadz/Ustadzah untuk mendaftar mandiri.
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
                      <span className="text-xs font-mono theme-primary-text font-bold block mt-0.5">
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

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-stone-200 dark:border-slate-800 shadow-none overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                  Daftar Pengajar
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Kelola akun Ustadz &amp; Ustadzah aktif.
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
              {filteredTeachers.map((p) => {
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
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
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
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-stone-200 dark:border-slate-800 shadow-none overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                Rekap Rapor Santri
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Nilai akhir dihitung otomatis dari evaluasi pertemuan pengajar.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
              <a
                href="/api/portal/export-rapor?format=pdf"
                download
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-heading font-bold text-xs transition whitespace-nowrap"
              >
                <span>Rekap semua · PDF</span>
              </a>
              <a
                href="/api/portal/export-rapor?format=xlsx"
                download
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-xs transition whitespace-nowrap"
              >
                <span>Rekap semua · Excel</span>
              </a>
            </div>
          </div>

          <div className="divide-y divide-stone-200 dark:divide-slate-800">
            {admin.students.map((s) => {
              const teacher = admin.teachers.find((t) => t.id === s.teacherId);
              return (
                <div key={s.id} className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-heading font-bold text-base text-slate-900 dark:text-white">
                          {s.name}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold theme-soft-badge border">
                          {s.programName}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Pembimbing: <strong className="text-slate-700 dark:text-slate-200">{teacher?.name || "Belum ditempatkan"}</strong> • Total Pertemuan:{" "}
                        <strong className="text-slate-700 dark:text-slate-200">{s.autoEval.totalSesi}x</strong>
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:inline-flex items-center gap-2 shrink-0">
                      <a
                        href={`/api/portal/export-rapor?format=pdf&studentId=${encodeURIComponent(s.id)}`}
                        download
                        className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/70 text-amber-950 dark:text-amber-200 border border-amber-300/80 dark:border-amber-800 text-xs font-bold transition whitespace-nowrap"
                      >
                        <span>Rapor PDF</span>
                      </a>
                      <a
                        href={`/api/portal/export-rapor?format=xlsx&studentId=${encodeURIComponent(s.id)}`}
                        download
                        className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl theme-soft-badge hover:opacity-90 border text-xs font-bold transition whitespace-nowrap"
                      >
                        <span>Rapor Excel</span>
                      </a>
                    </div>
                  </div>

                  {s.autoEval.hasSessions ? (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div className="p-3.5 rounded-2xl theme-soft-badge border flex flex-col justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wide block">
                          Nilai Akhir Otomatis
                        </span>
                        <span className="font-heading font-extrabold text-xl tabular-nums my-1 block">
                          {s.autoEval.skorAkhir}/100
                        </span>
                        <span className="text-xs font-bold block">
                          {s.autoEval.predikat.label}
                        </span>
                      </div>
                      {s.autoEval.indikatorLabels.map((lbl, idx) => (
                        <div
                          key={lbl}
                          className="p-3.5 rounded-2xl bg-sandWarm dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 flex flex-col justify-between"
                        >
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 block leading-snug">
                            {lbl}
                          </span>
                          <span className="font-heading font-extrabold text-lg text-slate-900 dark:text-white tabular-nums mt-2 block">
                            {s.autoEval.rataIndikator[idx]}/100
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Belum ada evaluasi sesi dari pengajar.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === "logo_tema" && isSuperAdmin && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-8 border border-stone-200 dark:border-slate-800 shadow-none">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <h3 className="font-heading font-bold text-xl text-slate-900 dark:text-white">
                  Tema &amp; Mode Tampilan
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Perubahan tema langsung diterapkan ke seluruh halaman.
                </p>
              </div>
              {onToggleDark && (
                <button
                  type="button"
                  onClick={onToggleDark}
                  className="px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-stone-300 dark:border-slate-700 text-xs font-bold flex items-center gap-2 self-start"
                >
                  <span>✨ / ☀️ Ganti Mode Terang / Gelap</span>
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
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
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

          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-8 border border-stone-200 dark:border-slate-800 shadow-none">
            <h3 className="font-heading font-bold text-xl text-slate-900 dark:text-white mb-5">
              Logo Lembaga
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
                  <span className="text-xs text-slate-500 dark:text-slate-400">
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
                        <span className="text-xs font-bold leading-tight">{lp.label}</span>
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
        <div className="space-y-6"><AdminProgramTools programs={data.programs} onAction={runAction}/>
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-8 border border-stone-200 dark:border-slate-800 shadow-none">
            <h3 className="font-heading font-bold text-xl text-slate-900 dark:text-white mb-4">
              Identitas Lembaga &amp; Honor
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
                  Nama Lembaga *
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
                  Perubahan identitas langsung diperbarui ke header dan email baru.
                </span>
                <button
                  type="submit"
                  className="px-6 py-3 rounded-2xl theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-xs sm:text-sm"
                >
                  Simpan Identitas &amp; Honor
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-8 border border-stone-200 dark:border-slate-800 shadow-none">
            <div className="mb-5">
              <h3 className="font-heading font-bold text-xl text-slate-900 dark:text-white">
                Program &amp; Tarif Bulanan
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
                      learningMethods: p.learningMethods,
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
                      <span className="px-2.5 py-0.5 rounded-full theme-primary-bg text-white text-xs font-bold">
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
                    <fieldset><legend className="text-xs font-semibold mb-2">Metode belajar</legend><div className="flex flex-wrap gap-3">{["Online","Offline"].map(method=><label key={method} className="admin-checkbox text-sm"><input type="checkbox" checked={prog.learningMethods.includes(method)} onChange={e=>setProgDrafts(prev=>prev.map((p,i)=>i===idx ? {...p,learningMethods:e.target.checked ? [...p.learningMethods,method] : p.learningMethods.filter(m=>m!==method)} : p))}/>{method}</label>)}</div></fieldset>
                    {prog.indicators.map((value, indicatorIndex)=><label key={indicatorIndex} className="block text-xs font-semibold">Indikator {indicatorIndex+1}<input required maxLength={120} className="w-full border rounded-lg px-3 py-2 mt-1 bg-white dark:bg-slate-900" value={value} onChange={e=>setProgDrafts(prev=>prev.map((p,i)=>i===idx ? {...p,indicators:p.indicators.map((v,n)=>n===indicatorIndex ? e.target.value : v)} : p))}/></label>)}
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

          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-8 border border-stone-200 dark:border-slate-800 shadow-none">
            <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white mb-4">
              Link Grup WhatsApp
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

      </div></div>
      <nav className="admin-bottom-nav" aria-label="Akses cepat administrasi">
        {navigation.map(({ id, label, icon: Icon }) => {
          const shortLabel =
            label === "Gaji Pengajar" ? "Gaji" :
            label === "Tema & Logo" ? "Tema" :
            label === "Program & pengaturan" ? "Program" : label;
          return (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 0.96 }}
              aria-current={activeTab === id ? "page" : undefined}
              onClick={() => {
                setActiveTab(id);
                document.getElementById("admin-panel")?.scrollIntoView({ block: "start", behavior: "smooth" });
              }}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{shortLabel}</span>
            </motion.button>
          );
        })}
      </nav>
      <AdminFeeModal key={feeStudent?.id ?? "closed"} student={feeStudent} onClose={()=>setFeeStudent(null)} onAction={runAction}/>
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
          <div className="admin-filters"><label>Pertemuan per minggu<input type="number" min={1} max={7} value={sFrequency} onChange={e=>setSFrequency(Number(e.target.value))}/></label><label>Jam belajar<input type="time" value={sTime} onChange={e=>setSTime(e.target.value)}/></label></div>
          <fieldset><legend className="text-xs font-semibold mb-2">Hari belajar</legend><div className="flex flex-wrap gap-2">{["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"].map((day,i)=><label key={day} className="inline-flex items-center gap-2 min-h-11 px-2 text-sm"><input type="checkbox" checked={sDays.includes(i)} onChange={e=>setSDays(e.target.checked ? [...sDays,i] : sDays.filter(n=>n!==i))}/>{day}</label>)}</div></fieldset>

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

          {sMode === "Offline" && (
            <div className="space-y-3 rounded-xl border border-sky-200 dark:border-sky-900 p-4">
              <div>
                <label htmlFor="admin-home-address" className="block text-sm font-semibold mb-1">Alamat rumah lengkap *</label>
                <textarea id="admin-home-address" required minLength={10} maxLength={500} rows={3} value={sHomeAddress} onChange={(e) => setSHomeAddress(e.target.value)} placeholder="Jalan, nomor rumah, RT/RW, kelurahan, kecamatan, kota/kabupaten" className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-base sm:text-sm" />
              </div>
              <div>
                <label htmlFor="admin-maps-url" className="block text-sm font-semibold mb-1">Tautan Google Maps (opsional)</label>
                <input id="admin-maps-url" type="url" maxLength={1000} value={sMapsUrl} onChange={(e) => setSMapsUrl(e.target.value)} placeholder="https://maps.app.goo.gl/..." className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-base sm:text-sm" />
              </div>
            </div>
          )}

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
                        "Iuran berhasil diverifikasi LUNAS!",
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

      {/* 4. WA Reminder Modal */}
      <PortalModal
        open={waModalOpen}
        onOpenChange={setWaModalOpen}
        title="Pengingat Iuran Bulanan WhatsApp (Grup Putra/Putri & Personal)"
      >
        <AdminScheduleReminders data={data} onAction={runAction}/>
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
                <p className="text-xs text-slate-600 dark:text-slate-300 mb-3">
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
                <p className="text-xs text-slate-600 dark:text-slate-300 mb-3">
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
                        <span className="text-xs text-slate-500 dark:text-slate-400 block">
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
          <form onSubmit={handlePayTeacherSubmit} className="space-y-4 text-sm"><p className="text-sm font-semibold">Periode {payPeriod}</p><p className="text-lg font-heading font-bold tabular-nums">Total: {money(payTeacher.binaanCount * payTeacher.salary.ratePerStudent + payBonus)}</p>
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
                  {money(payTeacher.binaanCount * payTeacher.salary.ratePerStudent)}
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
                Simpan pembayaran gaji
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
