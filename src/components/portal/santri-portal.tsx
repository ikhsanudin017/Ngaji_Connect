"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Home,
  MessageCircle,
  Upload,
  UserCog,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { money } from "@/lib/domain";
import { api } from "@/lib/client";
import { PasswordInput } from "../ui/password-input";
import {
  compressImageFileToDataUrl,
  copyTextWithToast,
  type PortalDashboardPayload,
  type PortalInvoiceRow,
} from "./portal-helpers";
import { PortalModal } from "./portal-modal";

type SantriTab = "beranda" | "rapor" | "iuran" | "akun";

export function SantriPortal({
  data,
  onRefresh,
}: {
  data: PortalDashboardPayload;
  onRefresh: () => Promise<void>;
}) {
  const santri = data.santri!;
  const banks = data.banks && data.banks.length > 0 ? data.banks : [data.bsi];
  const autoEval = santri.autoEval;
  const isPutra = santri.gender === "Putra";

  const [activeTab, setActiveTab] = useState<SantriTab>("beranda");

  const [uploadInvoice, setUploadInvoice] = useState<PortalInvoiceRow | null>(null);
  const [selectedBankName, setSelectedBankName] = useState(
    banks[0]?.bankName || "Bank Syariah Indonesia (BSI)",
  );
  const [senderName, setSenderName] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [proofName, setProofName] = useState("");
  const [proofDataUrl, setProofDataUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [previewInvoice, setPreviewInvoice] = useState<PortalInvoiceRow | null>(null);

  // Account settings state
  const [accEmail, setAccEmail] = useState("");
  const [accWa, setAccWa] = useState("");
  const [accOldPw, setAccOldPw] = useState("");
  const [accNewPw, setAccNewPw] = useState("");
  const [accConfirmPw, setAccConfirmPw] = useState("");
  const [savingAcc, setSavingAcc] = useState(false);

  const latestInvoice = santri.invoices[0] ?? null;
  const unpaidCount = santri.invoices.filter((b) => b.statusLabel !== "Lunas").length;
  const attendancePct =
    autoEval.hasSessions && autoEval.totalSesi > 0
      ? Math.round((autoEval.totalHadir / autoEval.totalSesi) * 100)
      : 0;

  const navigation: { id: SantriTab; label: string; shortLabel: string; icon: typeof Home; badge?: number }[] = [
    { id: "beranda", label: "Beranda & Kelas", shortLabel: "Beranda", icon: Home },
    { id: "rapor", label: "Rapor & Nilai", shortLabel: "Rapor", icon: BookOpen },
    { id: "iuran", label: "Iuran & Rekening", shortLabel: "Iuran", icon: CreditCard, badge: unpaidCount > 0 ? unpaidCount : undefined },
    { id: "akun", label: "Akun & Email", shortLabel: "Akun", icon: UserCog },
  ];

  function switchTab(tab: SantriTab) {
    setActiveTab(tab);
    document.getElementById("santri-workspace-panel")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function openUploadModal(bill: PortalInvoiceRow) {
    const matchedBank = banks.find((b) => b.bankName === bill.bankName) ?? banks[0];
    setSelectedBankName(
      matchedBank?.bankName || banks[0]?.bankName || "Bank Syariah Indonesia (BSI)",
    );
    setSenderName(bill.senderName || santri.guardianName || santri.name);
    setPaymentNote(bill.paymentNote || "");
    setProofName(bill.proofFileName || "");
    setProofDataUrl(bill.proofDataUrl || "");
    setUploadInvoice(bill);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file, 800, 0.72);
      setProofName(file.name);
      setProofDataUrl(compressed);
    } catch {
      toast.error("Gagal memproses gambar bukti transfer.");
    }
  }

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadInvoice) return;
    if (!proofDataUrl) {
      toast.error("Silakan pilih foto bukti transfer terlebih dahulu.");
      return;
    }
    setSubmitting(true);
    try {
      await api("/api/portal/action", "POST", {
        action: "upload-bukti-tf",
        invoiceId: uploadInvoice.id,
        bankName: selectedBankName,
        senderName: senderName.trim(),
        paymentNote: paymentNote.trim(),
        proofFileName: proofName || "bukti-tf.jpg",
        proofDataUrl,
      });
      toast.success(
        `Bukti transfer ke ${selectedBankName} berhasil dikirim! Menunggu verifikasi Bendahara.`,
      );
      setUploadInvoice(null);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengunggah bukti transfer.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAccountSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = accEmail.trim();
    const cleanWa = accWa.trim();
    const cleanNewPw = accNewPw.trim();

    if (!cleanEmail && !cleanWa && !cleanNewPw) {
      toast.error("Isi minimal satu perubahan: Email Pribadi, No. WhatsApp, atau Password baru.");
      return;
    }
    if (cleanNewPw && cleanNewPw !== accConfirmPw.trim()) {
      toast.error("Konfirmasi password baru tidak cocok.");
      return;
    }
    if ((cleanEmail || cleanNewPw) && !accOldPw.trim()) {
      toast.error("Masukkan password saat ini untuk verifikasi perubahan.");
      return;
    }

    setSavingAcc(true);
    try {
      const res = (await api("/api/portal/action", "POST", {
        action: "update-own-account",
        currentPassword: accOldPw,
        email: cleanEmail || undefined,
        whatsapp: cleanWa || undefined,
        newPassword: cleanNewPw || undefined,
      })) as { ok: boolean; passwordChanged?: boolean; email?: string | null };

      setAccEmail("");
      setAccWa("");
      setAccOldPw("");
      setAccNewPw("");
      setAccConfirmPw("");

      if (res.passwordChanged) {
        toast.success("Password berhasil diperbarui. Silakan masuk kembali.");
        await api("/api/auth/logout", "POST", {}).catch(() => undefined);
        window.location.assign("/login");
      } else {
        toast.success(
          res.email
            ? `Email login diperbarui menjadi ${res.email}!`
            : "Data akun berhasil diperbarui!",
        );
        await onRefresh();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui data akun.");
    } finally {
      setSavingAcc(false);
    }
  }

  const raporCard = (
    <div
      id="printable-rapor"
      className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl p-5 sm:p-7 border border-stone-200 dark:border-slate-800"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-stone-200 dark:border-slate-800">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider theme-accent-text">
            Rapor Perkembangan Otomatis
          </span>
          <h2 className="font-heading font-extrabold text-xl sm:text-2xl text-slate-900 dark:text-white mt-0.5">
            {santri.name}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Program: <strong>{santri.programName}</strong> ({santri.meetingsPerWeek ?? 2}x/minggu)\n▸ Pembimbing:{" "}
            <strong>{santri.teacherName || "Menunggu Penempatan"}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <span
            className={`px-3 py-1 rounded-full text-xs font-extrabold border ${autoEval.predikat.badgeClass}`}
          >
            {autoEval.predikat.label}
          </span>
          <a
            href="/api/portal/export-rapor?format=pdf"
            download
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-heading font-bold text-xs transition"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>PDF</span>
          </a>
          <a
            href="/api/portal/export-rapor?format=xlsx"
            download
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-950 font-heading font-bold text-xs transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Excel</span>
          </a>
        </div>
      </div>

      {!autoEval.hasSessions ? (
        <div className="py-8 text-center">
          <p className="font-heading font-bold text-base text-slate-800 dark:text-white">
            Menunggu Penilaian Pertemuan Pertama
          </p>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto leading-relaxed">
            Begitu pengajar mencatat evaluasi pertemuan, nilai akhir dan indikator rapor Anda
            akan dihitung otomatis dan bisa diunduh dalam PDF maupun Excel.
          </p>
          {autoEval.pemetaanAwal && (
            <div className="mt-5 p-4 rounded-2xl bg-goldSoft/80 dark:bg-amber-950/60 border border-amber-300/70 dark:border-amber-800 text-xs max-w-md mx-auto text-left">
              <span className="font-bold text-amber-900 dark:text-amber-200 block">
                Pemetaan Awal: {autoEval.pemetaanAwal.skorAwal}/100
              </span>
              <span className="text-slate-700 dark:text-slate-300 mt-0.5 block">
                {autoEval.pemetaanAwal.capaianAwal}
              </span>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="p-4 rounded-2xl theme-soft-badge border">
              <span className="text-[11px] font-bold uppercase block">Nilai Akhir Otomatis</span>
              <span className="font-heading font-extrabold text-2xl sm:text-3xl mt-1 block tabular-nums">
                {autoEval.skorAkhir}
                <span className="text-sm font-semibold">/100</span>
              </span>
              <span className="text-[11px] font-semibold block mt-0.5">
                Rata-rata {autoEval.totalSesi} pertemuan
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-sandWarm dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700">
              <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 block">
                Kehadiran Sesi
              </span>
              <span className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white mt-1 block tabular-nums">
                {autoEval.totalHadir}/{autoEval.totalSesi}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5 tabular-nums">
                {attendancePct}% hadir
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-goldSoft/80 dark:bg-amber-950/60 border border-amber-300/70 dark:border-amber-800">
              <span className="text-[11px] font-bold uppercase text-amber-900 dark:text-amber-300 block">
                Pemetaan Awal
              </span>
              <span className="font-heading font-extrabold text-xl text-amber-950 dark:text-amber-100 mt-1 block tabular-nums">
                {autoEval.pemetaanAwal
                  ? `${autoEval.pemetaanAwal.skorAwal}/100`
                  : "Belum dipetakan"}
              </span>
              <span className="text-[11px] text-amber-800 dark:text-amber-200 block mt-0.5 truncate">
                {autoEval.pemetaanAwal
                  ? autoEval.pemetaanAwal.capaianAwal
                  : "Target awal program"}
              </span>
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Akumulasi Rata-Rata Indikator ({santri.programName})
            </h3>
            {autoEval.indikatorLabels.map((label, idx) => {
              const val = autoEval.rataIndikator[idx] || 0;
              return (
                <div
                  key={label}
                  className="bg-sandWarm dark:bg-slate-800/70 p-3.5 rounded-2xl border border-stone-200/80 dark:border-slate-700"
                >
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <span className="text-slate-800 dark:text-slate-100">{label}</span>
                    <span className="theme-primary-text tabular-nums">{val}/100</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-stone-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full rounded-full theme-primary-bg transition-all duration-500"
                      style={{ width: `${val}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 p-4 rounded-2xl bg-goldSoft/60 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs">
            <span className="font-bold text-amber-950 dark:text-amber-200 block mb-1">
              Materi Terakhir: {autoEval.materiTerakhir}
            </span>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              &ldquo;{autoEval.catatanTerakhir}&rdquo;
            </p>
          </div>

          <div className="mt-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-3">
              Riwayat Pertemuan Tercatat ({santri.evaluations.length})
            </h3>

            {/* Mobile Cards */}
            <div className="space-y-2.5 md:hidden">
              {santri.evaluations.map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-2xl bg-stone-50 dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-slate-900 dark:text-white block">
                      {r.sessionDate} • {r.material}
                    </span>
                    <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {r.notes}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl theme-soft-badge border font-extrabold tabular-nums shrink-0">
                    {r.averageScore}
                  </span>
                </div>
              ))}
            </div>

            {/* Desktop Ledger Table */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-stone-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-sandWarm dark:bg-slate-800/80 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 border-b border-stone-200 dark:border-slate-800">
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4">Materi</th>
                    <th className="py-3 px-4">Catatan Pembimbing</th>
                    <th className="py-3 px-4 text-right">Skor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-slate-800">
                  {santri.evaluations.map((r) => (
                    <tr key={r.id} className="hover:bg-stone-50/80 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">{r.sessionDate}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{r.material}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{r.notes}</td>
                      <td className="py-3 px-4 text-right font-heading font-extrabold theme-primary-text tabular-nums">
                        {r.averageScore}/100
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );

  const iuranCard = (
    <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl p-5 sm:p-6 lg:p-7 border border-stone-200 dark:border-slate-800 no-print">
      <div className="lg:grid lg:grid-cols-12 lg:gap-7 lg:items-start">
        <div className="lg:col-span-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider theme-accent-text">
              Iuran Bulanan
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold theme-soft-badge border">
              {banks.length} Rekening Resmi
            </span>
          </div>
          <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white mb-3">
            Pilihan Rekening Transfer Lembaga
          </h3>

          <div className="space-y-2.5 mb-5 lg:mb-0">
            {banks.map((bank, idx) => (
              <div
                key={bank.id || `${bank.bankCode}-${idx}`}
                className="p-3.5 rounded-2xl bg-sandWarm dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {bank.bankName} (Kode {bank.bankCode})
                  </span>
                  {bank.isPrimary && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold theme-soft-badge border">
                      Utama
                    </span>
                  )}
                </div>
                <div className="flex justify-between items-center gap-2 pt-0.5">
                  <span className="font-mono font-extrabold text-sm theme-primary-text tabular-nums">
                    {bank.accountNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyTextWithToast(
                        bank.accountNumber,
                        `No. Rekening ${bank.bankName} (${bank.accountNumber}) disalin!`,
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-[11px] font-bold theme-primary-text hover:opacity-90"
                  >
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>Salin</span>
                  </button>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  a.n.{" "}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {bank.accountHolder}
                  </strong>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 lg:border-l lg:border-stone-200 dark:lg:border-slate-800 lg:pl-7">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-3">
            Daftar Tagihan Bulanan ({santri.invoices.length})
          </h4>
          <div className="space-y-3">
            {santri.invoices.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">
                Belum ada tagihan bulanan tercatat.
              </p>
            ) : (
              santri.invoices.map((bill) => {
                let badgeClass =
                  "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200";
                if (bill.statusLabel === "Lunas") {
                  badgeClass =
                    "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200";
                } else if (bill.statusLabel === "Menunggu Verifikasi") {
                  badgeClass =
                    "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200";
                }

                return (
                  <div
                    key={bill.id}
                    className="p-4 rounded-2xl border border-stone-200 dark:border-slate-700 bg-stone-50/70 dark:bg-slate-800/60"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-heading font-bold text-sm text-slate-900 dark:text-white">
                        {bill.periodLabel}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badgeClass}`}
                      >
                        {bill.statusLabel}
                      </span>
                    </div>
                    <p className="font-heading font-extrabold text-base theme-primary-text tabular-nums mb-1">
                      {money(bill.amount)}
                    </p>
                    {bill.bankName && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                        Tujuan: <strong>{bill.bankName}</strong>
                      </p>
                    )}
                    {bill.adminNote && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mb-2">
                        Catatan Bendahara: {bill.adminNote}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {bill.statusLabel !== "Lunas" && (
                        <button
                          type="button"
                          onClick={() => openUploadModal(bill)}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl theme-primary-bg hover:opacity-95 text-white text-xs font-bold transition"
                        >
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {bill.proofFileName ? "Upload Ulang Bukti TF" : "Upload Bukti TF"}
                          </span>
                        </button>
                      )}
                      {bill.proofDataUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewInvoice(bill)}
                          className="min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-xs font-semibold"
                        >
                          Lihat Bukti TF
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="santri-portal max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:py-8">
      {/* Mobile Header (< lg) — Tidak Diubah */}
      <header className="lg:hidden theme-primary-bg text-white rounded-2xl p-5 mb-5 flex flex-col gap-4 no-print">
        <div className="min-w-0">
          <div className="inline-flex flex-wrap items-center gap-2 bg-white/15 px-3 py-1 rounded-full text-xs font-semibold text-amber-200 mb-2">
            <span>
              {santri.gender} • {santri.programName} • {santri.learningMode} (
              {santri.meetingsPerWeek ?? 2}x/minggu)
            </span>
          </div>
          <h1 className="font-heading font-extrabold text-xl tracking-tight">
            Ahlan wa Sahlan, {santri.name}
          </h1>
          <p className="text-xs text-white/90 mt-1">
            Pembimbing: <strong>{santri.teacherName || "Menunggu Penempatan"}</strong>
            {santri.schedulePreference ? (
              <>
                {" "}\n▸ Jadwal: <strong>{santri.schedulePreference}</strong>
              </>
            ) : null}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 w-full shrink-0">
          <a
            href={santri.waGroupUrl}
            target="_blank"
            rel="noreferrer"
            className={`col-span-2 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2.5 rounded-xl ${
              isPutra ? "bg-sky-600 hover:bg-sky-500" : "bg-pink-600 hover:bg-pink-500"
            } text-white font-heading font-bold text-xs transition`}
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>Grup WA {santri.gender}</span>
          </a>
          <a
            href="/api/portal/export-rapor?format=pdf"
            download
            className="w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-heading font-bold text-xs transition"
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            <span>Rapor PDF</span>
          </a>
          <a
            href="/api/portal/export-rapor?format=xlsx"
            download
            className="w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 font-heading font-bold text-xs transition"
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            <span>Rapor Excel</span>
          </a>
        </div>
      </header>

      {/* Desktop Executive Command Header (lg+) */}
      <header className="hidden lg:flex items-center justify-between gap-6 pb-5 mb-6 no-print">
        <div className="min-w-0">
          <p className="text-xs font-semibold theme-primary-text">
            Santri {santri.gender} • {santri.programName} • {santri.learningMode} (
            {santri.meetingsPerWeek ?? 2}x/minggu)
          </p>
          <h1 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white tracking-tight mt-1">
            Ahlan wa Sahlan, {santri.name}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Pembimbing:{" "}
            <strong className="text-slate-700 dark:text-slate-200">
              {santri.teacherName || "Menunggu Penempatan"}
            </strong>
            {santri.schedulePreference ? (
              <>
                {" "}\n▸ Jadwal:{" "}
                <strong className="text-slate-700 dark:text-slate-200">
                  {santri.schedulePreference}
                </strong>
              </>
            ) : null}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href={santri.waGroupUrl}
            target="_blank"
            rel="noreferrer"
            className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl ${
              isPutra ? "bg-sky-600 hover:bg-sky-500" : "bg-pink-600 hover:bg-pink-500"
            } text-white font-heading font-bold text-xs transition`}
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>Grup WA {santri.gender}</span>
          </a>
          <a
            href="/api/portal/export-rapor?format=pdf"
            download
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-stone-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 border border-stone-300 dark:border-slate-700 font-heading font-bold text-xs transition"
          >
            <FileText className="w-4 h-4 theme-accent-text" aria-hidden="true" />
            <span>Rapor PDF</span>
          </a>
          <a
            href="/api/portal/export-rapor?format=xlsx"
            download
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-xs transition"
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            <span>Rapor Excel</span>
          </a>
        </div>
      </header>

      {/* Mobile 2x2 Metric Cards (< lg) — Tidak Diubah */}
      <dl className="lg:hidden grid grid-cols-2 gap-3 mb-6 no-print">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-stone-200 dark:border-slate-800">
          <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Nilai Akhir Rapor
          </dt>
          <dd className="font-heading font-extrabold text-xl theme-primary-text tabular-nums mt-1">
            {autoEval.hasSessions ? `${autoEval.skorAkhir}/100` : "Belum ada"}
          </dd>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {autoEval.hasSessions ? autoEval.predikat.label : "Menunggu sesi pertama"}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-stone-200 dark:border-slate-800">
          <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Kehadiran Belajar
          </dt>
          <dd className="font-heading font-extrabold text-xl text-slate-900 dark:text-white tabular-nums mt-1">
            {autoEval.totalHadir}/{autoEval.totalSesi}
          </dd>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {autoEval.hasSessions ? `${attendancePct}% kehadiran` : "0 sesi tercatat"}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-stone-200 dark:border-slate-800">
          <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Status Iuran
          </dt>
          <dd className="font-heading font-extrabold text-lg text-slate-900 dark:text-white tabular-nums mt-1 truncate">
            {latestInvoice ? money(latestInvoice.amount) : "—"}
          </dd>
          <p className="text-[11px] font-semibold theme-accent-text mt-0.5 truncate">
            {latestInvoice ? latestInvoice.statusLabel : "Belum ada tagihan"}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-stone-200 dark:border-slate-800">
          <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Jadwal Belajar
          </dt>
          <dd className="font-heading font-extrabold text-lg text-slate-900 dark:text-white mt-1">
            {santri.meetingsPerWeek ?? 2}x / Minggu
          </dd>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {santri.schedulePreference || "Jadwal fleksibel"}
          </p>
        </div>
      </dl>

      {/* Desktop Unified 4-Column KPI Ledger (lg+) */}
      <dl className="hidden lg:grid lg:grid-cols-4 border-y border-stone-200 dark:border-slate-800 divide-x divide-stone-200 dark:divide-slate-800 py-5 mb-7 no-print">
        <div className="pr-5">
          <dt className="text-xs text-slate-500 dark:text-slate-400">Nilai Akhir Rapor</dt>
          <dd className="font-heading font-extrabold text-2xl theme-primary-text tabular-nums my-1 tracking-tight">
            {autoEval.hasSessions ? `${autoEval.skorAkhir}/100` : "Belum ada"}
          </dd>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {autoEval.hasSessions ? autoEval.predikat.label : "Menunggu sesi pertama"}
          </p>
        </div>

        <div className="px-5">
          <dt className="text-xs text-slate-500 dark:text-slate-400">Kehadiran Belajar</dt>
          <dd className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white tabular-nums my-1 tracking-tight">
            {autoEval.totalHadir}/{autoEval.totalSesi}
          </dd>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {autoEval.hasSessions ? `${attendancePct}% kehadiran` : "0 sesi tercatat"}
          </p>
        </div>

        <div className="px-5">
          <dt className="text-xs text-slate-500 dark:text-slate-400">Status Iuran</dt>
          <dd className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white tabular-nums my-1 tracking-tight truncate">
            {latestInvoice ? money(latestInvoice.amount) : "—"}
          </dd>
          <p className="text-xs font-semibold theme-accent-text truncate">
            {latestInvoice ? latestInvoice.statusLabel : "Belum ada tagihan"}
          </p>
        </div>

        <div className="pl-5">
          <dt className="text-xs text-slate-500 dark:text-slate-400">Jadwal Belajar</dt>
          <dd className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white my-1 tracking-tight">
            {santri.meetingsPerWeek ?? 2}x / Minggu
          </dd>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {santri.schedulePreference || "Jadwal fleksibel"}
          </p>
        </div>
      </dl>

      {/* Workspace Grid: Desktop Sticky Sidebar + Main Panel */}
      <div className="lg:grid lg:grid-cols-[216px_minmax(0,1fr)] lg:gap-7 items-start">
        {/* Desktop Left Sidebar Rail */}
        <nav
          className="hidden lg:grid gap-1.5 sticky top-24 bg-white dark:bg-slate-900 p-2.5 rounded-2xl border border-stone-200 dark:border-slate-800 no-print"
          aria-label="Navigasi Portal Santri"
        >
          {navigation.map(({ id, label, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => switchTab(id)}
                className={`relative flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl text-xs font-bold transition text-left ${
                  active
                    ? "theme-soft-badge border"
                    : "text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </span>
                {badge !== undefined && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500 text-white tabular-nums">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Main Workspace Panel */}
        <div id="santri-workspace-panel" className="min-w-0 space-y-6 scroll-mt-24">
          {activeTab === "beranda" && (
            <>
              {/* Online Class Room Card */}
              {santri.learningMode === "Online" && (
                <div className="no-print">
                  {santri.teacherName && santri.learningLink ? (
                    <div className="bg-teal-50/90 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-2xl sm:rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-teal-900 dark:text-teal-200">
                          <Video className="w-4 h-4" aria-hidden="true" />
                          <span>
                            Ruang Kelas Online Aktif ({santri.onlinePlatform || "Online"})
                          </span>
                        </span>
                        <p className="font-mono text-xs sm:text-sm font-bold text-blue-700 dark:text-blue-400 mt-1.5 break-all">
                          {santri.learningLink}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            copyTextWithToast(santri.learningLink, "Link kelas disalin!")
                          }
                          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 text-xs font-bold"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Salin Link</span>
                        </button>
                        <a
                          href={santri.learningLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold"
                        >
                          <span>Masuk Kelas</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 rounded-2xl p-4 sm:p-5 text-xs sm:text-sm text-amber-950 dark:text-amber-200">
                      <strong>Link Ruang Kelas Online</strong> akan tampil otomatis setelah Admin
                      menempatkan pengajar {isPutra ? "Ustadz" : "Ustadzah"} untuk Anda.
                    </div>
                  )}
                </div>
              )}

              {/* Quick Summary Cards on Mobile (< lg) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:hidden">
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-stone-200 dark:border-slate-800 flex flex-col justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider theme-primary-text">
                      Perkembangan Belajar
                    </span>
                    <h2 className="font-heading font-bold text-base text-slate-900 dark:text-white mt-1">
                      {autoEval.hasSessions
                        ? `Skor Akhir ${autoEval.skorAkhir}/100 (${autoEval.predikat.label})`
                        : "Belum Ada Penilaian Sesi"}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {autoEval.hasSessions
                        ? `Materi terakhir: ${autoEval.materiTerakhir}`
                        : "Catatan bacaan dan skor pertemuan akan muncul otomatis di tab Rapor."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchTab("rapor")}
                    className="w-full min-h-[42px] px-4 py-2.5 rounded-xl theme-soft-badge border text-xs font-bold"
                  >
                    Buka Detail Rapor →
                  </button>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-stone-200 dark:border-slate-800 flex flex-col justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider theme-accent-text">
                      Administrasi Iuran
                    </span>
                    <h2 className="font-heading font-bold text-base text-slate-900 dark:text-white mt-1">
                      {latestInvoice
                        ? `${latestInvoice.periodLabel} • ${money(latestInvoice.amount)}`
                        : "Tagihan Bulanan"}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Status:{" "}
                      <strong>
                        {latestInvoice ? latestInvoice.statusLabel : "Belum ada tagihan"}
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchTab("iuran")}
                    className="w-full min-h-[42px] px-4 py-2.5 rounded-xl theme-primary-bg text-white text-xs font-bold"
                  >
                    {unpaidCount > 0 ? "Upload Bukti Transfer →" : "Lihat Rekening & Tagihan →"}
                  </button>
                </div>
              </div>

              {/* Desktop Executive Overview (lg+) */}
              <div className="hidden lg:block space-y-6">
                <div className="grid grid-cols-2 gap-6 items-stretch">
                  <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-stone-200 dark:border-slate-800 flex flex-col justify-between gap-5">
                    <div>
                      <div className="flex items-start justify-between gap-3 pb-4 border-b border-stone-200 dark:border-slate-800">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider theme-primary-text">
                            Ringkasan Rapor Otomatis
                          </span>
                          <h2 className="font-heading font-bold text-lg text-slate-900 dark:text-white mt-0.5">
                            {autoEval.hasSessions
                              ? `Skor Akhir ${autoEval.skorAkhir}/100`
                              : "Menunggu Penilaian Pertama"}
                          </h2>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-extrabold border shrink-0 ${autoEval.predikat.badgeClass}`}
                        >
                          {autoEval.predikat.label}
                        </span>
                      </div>

                      {autoEval.hasSessions ? (
                        <div className="mt-4 space-y-3">
                          {autoEval.indikatorLabels.map((label, idx) => {
                            const val = autoEval.rataIndikator[idx] || 0;
                            return (
                              <div key={label}>
                                <div className="flex items-center justify-between text-xs font-semibold mb-1">
                                  <span className="text-slate-700 dark:text-slate-200">{label}</span>
                                  <span className="theme-primary-text font-bold tabular-nums">
                                    {val}/100
                                  </span>
                                </div>
                                <div className="w-full h-2 rounded-full bg-stone-100 dark:bg-slate-800 overflow-hidden">
                                  <div
                                    className="h-full rounded-full theme-primary-bg"
                                    style={{ width: `${val}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                          <div className="pt-2 text-xs text-slate-600 dark:text-slate-300">
                            Materi terakhir:{" "}
                            <strong className="text-slate-900 dark:text-white">
                              {autoEval.materiTerakhir}
                            </strong>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-4 leading-relaxed">
                          Begitu pengajar mencatat evaluasi pertemuan pertama, skor indikator dan
                          grafik perkembangan bacaan Anda akan tampil otomatis di sini.
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => switchTab("rapor")}
                      className="w-full min-h-[42px] px-4 py-2.5 rounded-xl theme-soft-badge border text-xs font-bold hover:opacity-90 transition"
                    >
                      Buka Detail Rapor &amp; Riwayat Lengkap →
                    </button>
                  </div>

                  <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-stone-200 dark:border-slate-800 flex flex-col justify-between gap-5">
                    <div>
                      <div className="flex items-start justify-between gap-3 pb-4 border-b border-stone-200 dark:border-slate-800">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider theme-accent-text">
                            Administrasi Iuran Bulanan
                          </span>
                          <h2 className="font-heading font-bold text-lg text-slate-900 dark:text-white mt-0.5">
                            {latestInvoice
                              ? `${latestInvoice.periodLabel} • ${money(latestInvoice.amount)}`
                              : "Status Tagihan Iuran"}
                          </h2>
                        </div>
                        {latestInvoice && (
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                              latestInvoice.statusLabel === "Lunas"
                                ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
                                : latestInvoice.statusLabel === "Menunggu Verifikasi"
                                  ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
                                  : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                            }`}
                          >
                            {latestInvoice.statusLabel}
                          </span>
                        )}
                      </div>

                      {banks[0] && (
                        <div className="mt-4 p-3.5 rounded-2xl bg-sandWarm dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {banks[0].bankName} (Kode {banks[0].bankCode})
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold theme-soft-badge border">
                              Rekening Utama
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="font-mono font-extrabold text-sm theme-primary-text tabular-nums">
                              {banks[0].accountNumber}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                copyTextWithToast(
                                  banks[0].accountNumber,
                                  `No. Rekening ${banks[0].bankName} disalin!`,
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-[11px] font-bold theme-primary-text"
                            >
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>Salin</span>
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            a.n.{" "}
                            <strong className="text-slate-700 dark:text-slate-200">
                              {banks[0].accountHolder}
                            </strong>
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      {latestInvoice && latestInvoice.statusLabel !== "Lunas" && (
                        <button
                          type="button"
                          onClick={() => openUploadModal(latestInvoice)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2.5 rounded-xl theme-primary-bg hover:opacity-95 text-white text-xs font-bold transition"
                        >
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Upload Bukti TF</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => switchTab("iuran")}
                        className="flex-1 min-h-[42px] px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition"
                      >
                        Semua Rekening &amp; Tagihan →
                      </button>
                    </div>
                  </div>
                </div>

                {santri.evaluations.length > 0 && (
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-stone-200 dark:border-slate-800 overflow-hidden">
                    <div className="px-6 py-4 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between">
                      <div>
                        <h3 className="font-heading font-bold text-base text-slate-900 dark:text-white">
                          Evaluasi Pertemuan Terakhir
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Menampilkan {Math.min(3, santri.evaluations.length)} dari{" "}
                          {santri.evaluations.length} pertemuan tercatat.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => switchTab("rapor")}
                        className="text-xs font-bold theme-primary-text hover:underline"
                      >
                        Lihat Semua ({santri.evaluations.length}) →
                      </button>
                    </div>
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-sandWarm dark:bg-slate-800/70 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 border-b border-stone-200 dark:border-slate-800">
                          <th className="py-3 px-6">Tanggal</th>
                          <th className="py-3 px-4">Materi</th>
                          <th className="py-3 px-4">Catatan Pembimbing</th>
                          <th className="py-3 px-6 text-right">Skor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200 dark:divide-slate-800">
                        {santri.evaluations.slice(0, 3).map((r) => (
                          <tr key={r.id}>
                            <td className="py-3 px-6 font-mono whitespace-nowrap">
                              {r.sessionDate}
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                              {r.material}
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                              {r.notes}
                            </td>
                            <td className="py-3 px-6 text-right font-heading font-extrabold theme-primary-text tabular-nums">
                              {r.averageScore}/100
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === "rapor" && raporCard}

          {activeTab === "iuran" && iuranCard}

          {activeTab === "akun" && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl p-5 sm:p-7 border border-stone-200 dark:border-slate-800 max-w-2xl">
              <div className="pb-4 mb-5 border-b border-stone-200 dark:border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider theme-primary-text">
                  Identitas &amp; Keamanan Akun
                </span>
                <h2 className="font-heading font-bold text-lg sm:text-xl text-slate-900 dark:text-white mt-0.5">
                  Pengaturan Email Pribadi, WhatsApp &amp; Password
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Ganti email bawaan dengan email pribadi Anda (Gmail/Yahoo) agar lebih mudah diingat saat login.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-sandWarm dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 text-xs mb-5">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Nama Santri</span>
                  <strong className="text-slate-900 dark:text-white text-sm">{santri.name}</strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Program &amp; Pembina</span>
                  <strong className="text-slate-900 dark:text-white text-sm">
                    {santri.programName} • {santri.teacherName || "Belum ditentukan"}
                  </strong>
                </div>
              </div>

              <form onSubmit={handleAccountSubmit} className="space-y-4 text-sm">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="s-acc-email" className="block text-xs font-bold mb-1">
                      Email Pribadi Baru (Opsional)
                    </label>
                    <input
                      id="s-acc-email"
                      type="email"
                      autoComplete="email"
                      value={accEmail}
                      onChange={(e) => setAccEmail(e.target.value)}
                      placeholder="nama@gmail.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="s-acc-wa" className="block text-xs font-bold mb-1">
                      No. WhatsApp Baru (Opsional)
                    </label>
                    <input
                      id="s-acc-wa"
                      type="tel"
                      value={accWa}
                      onChange={(e) => setAccWa(e.target.value)}
                      placeholder="0852-xxxx-xxxx"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="s-acc-oldpw" className="block text-xs font-bold mb-1">
                    Password Saat Ini (Wajib jika ubah email atau password)
                  </label>
                  <PasswordInput
                    id="s-acc-oldpw"
                    autoComplete="current-password"
                    value={accOldPw}
                    onChange={(e) => setAccOldPw(e.target.value)}
                    placeholder="Masukkan password saat ini"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="s-acc-newpw" className="block text-xs font-bold mb-1">
                      Password Baru (Opsional, min. 5 karakter)
                    </label>
                    <PasswordInput
                      id="s-acc-newpw"
                      minLength={5}
                      maxLength={72}
                      autoComplete="new-password"
                      value={accNewPw}
                      onChange={(e) => setAccNewPw(e.target.value)}
                      placeholder="Kosongkan jika tidak ganti"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="s-acc-confirmpw" className="block text-xs font-bold mb-1">
                      Ulangi Password Baru
                    </label>
                    <PasswordInput
                      id="s-acc-confirmpw"
                      minLength={5}
                      maxLength={72}
                      autoComplete="new-password"
                      value={accConfirmPw}
                      onChange={(e) => setAccConfirmPw(e.target.value)}
                      placeholder="Ulangi password baru"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={savingAcc}
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl theme-primary-bg hover:opacity-95 text-white text-xs font-bold transition"
                  >
                    {savingAcc ? "Menyimpan…" : "Simpan Perubahan Akun"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Android-Native Bottom Navigation Bar (4 Direct Tabs, Zero Pop-up) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-stone-200 dark:border-slate-800 px-2 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom,0px))] flex items-center justify-around gap-1 no-print"
        aria-label="Navigasi Portal Santri Mobile"
      >
        {navigation.map(({ id, shortLabel, icon: Icon, badge }) => {
          const active = activeTab === id;
          return (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 0.95 }}
              aria-current={active ? "page" : undefined}
              onClick={() => switchTab(id)}
              className={`relative flex-1 flex flex-col items-center justify-center gap-1 min-h-[52px] rounded-xl text-[11px] font-bold transition-colors ${
                active
                  ? "theme-primary-text"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="santri-bottom-pill"
                  transition={{ type: "spring", stiffness: 440, damping: 34 }}
                  className="absolute inset-0 rounded-xl theme-soft-badge border -z-10"
                />
              )}
              <span className="relative">
                <Icon className="w-5 h-5" aria-hidden="true" />
                {badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-rose-500 text-white tabular-nums">
                    {badge}
                  </span>
                )}
              </span>
              <span>{shortLabel}</span>
            </motion.button>
          );
        })}
      </nav>

      {/* Upload Bukti TF Modal */}
      <PortalModal
        open={Boolean(uploadInvoice)}
        onOpenChange={(open) => {
          if (!open) setUploadInvoice(null);
        }}
        title={uploadInvoice ? `Upload Bukti Transfer — ${uploadInvoice.periodLabel}` : ""}
      >
        {uploadInvoice && (
          <form onSubmit={handleUploadSubmit} className="space-y-4 text-sm">
            <div>
              <label htmlFor="m-tf-bank" className="block text-xs font-bold mb-1">
                Pilih Rekening Bank Tujuan Transfer *
              </label>
              <select
                id="m-tf-bank"
                value={selectedBankName}
                onChange={(e) => setSelectedBankName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-bold text-xs"
              >
                {banks.map((b, idx) => (
                  <option key={b.id || `${b.bankCode}-${idx}`} value={b.bankName}>
                    {b.bankName} — {b.accountNumber} (a.n. {b.accountHolder})
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3.5 rounded-2xl theme-soft-badge border text-xs">
              <strong>Nominal Tagihan:</strong>{" "}
              <span className="font-extrabold tabular-nums">{money(uploadInvoice.amount)}</span>
            </div>

            <div>
              <label htmlFor="m-tf-pengirim" className="block text-xs font-bold mb-1">
                Nama Pengirim di Rekening *
              </label>
              <input
                id="m-tf-pengirim"
                type="text"
                required
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Contoh: Hendra Mubarok"
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
              />
            </div>
            <div>
              <label htmlFor="m-tf-file" className="block text-xs font-bold mb-1">
                Foto / Screenshot Bukti Transfer *
              </label>
              <input
                id="m-tf-file"
                type="file"
                accept="image/*"
                required={!proofDataUrl}
                onChange={handleFileChange}
                className="w-full px-3 py-2 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs"
              />
              {proofDataUrl && (
                <div className="mt-2.5 p-2.5 rounded-xl theme-soft-badge border flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={proofDataUrl}
                    alt="Preview Bukti TF"
                    className="w-20 h-20 object-cover rounded-lg border border-stone-300"
                  />
                  <span className="font-bold text-xs truncate">
                    {proofName || "Siap dikirim"}
                  </span>
                </div>
              )}
            </div>
            <div>
              <label htmlFor="m-tf-catatan" className="block text-xs font-bold mb-1">
                Catatan Tambahan (Opsional)
              </label>
              <input
                id="m-tf-catatan"
                type="text"
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder="Contoh: Transfer via Mobile Banking"
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
              />
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUploadInvoice(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl theme-primary-bg text-white text-xs font-bold"
              >
                {submitting ? "Mengirim…" : "Kirim Bukti Transfer"}
              </button>
            </div>
          </form>
        )}
      </PortalModal>

      {/* Preview Bukti TF Modal */}
      <PortalModal
        open={Boolean(previewInvoice)}
        onOpenChange={(open) => {
          if (!open) setPreviewInvoice(null);
        }}
        title={previewInvoice ? `Bukti Transfer — ${previewInvoice.periodLabel}` : ""}
      >
        {previewInvoice && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-2xl bg-sandWarm dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs space-y-1">
              <p>
                <strong>Bulan Tagihan:</strong> {previewInvoice.periodLabel} —{" "}
                <span className="theme-primary-text font-bold tabular-nums">
                  {money(previewInvoice.amount)}
                </span>
              </p>
              <p>
                <strong>Bank Tujuan:</strong> {previewInvoice.bankName || "-"}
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
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewInvoice(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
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
