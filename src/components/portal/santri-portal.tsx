"use client";

import { useState } from "react";
import { toast } from "sonner";
import { money } from "@/lib/domain";
import { api } from "@/lib/client";
import {
  compressImageFileToDataUrl,
  copyTextWithToast,
  type PortalDashboardPayload,
  type PortalInvoiceRow,
} from "./portal-helpers";
import { PortalModal } from "./portal-modal";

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

  const [uploadInvoice, setUploadInvoice] = useState<PortalInvoiceRow | null>(null);
  const [selectedBankName, setSelectedBankName] = useState(banks[0]?.bankName || "Bank Syariah Indonesia (BSI)");
  const [senderName, setSenderName] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [proofName, setProofName] = useState("");
  const [proofDataUrl, setProofDataUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [previewInvoice, setPreviewInvoice] = useState<PortalInvoiceRow | null>(null);

  function openUploadModal(bill: PortalInvoiceRow) {
    const matchedBank = banks.find((b) => b.bankName === bill.bankName) ?? banks[0];
    setSelectedBankName(matchedBank?.bankName || banks[0]?.bankName || "Bank Syariah Indonesia (BSI)");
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
      toast.success(`Bukti transfer ke ${selectedBankName} berhasil dikirim! Menunggu verifikasi Bendahara.`);
      setUploadInvoice(null);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengunggah bukti transfer.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Santri Header */}
      <div className="theme-primary-bg text-white rounded-3xl p-5 sm:p-8 mb-6 shadow-soft-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div>
          <div className="inline-flex flex-wrap items-center gap-2 bg-white/15 px-3 py-1 rounded-full text-xs font-semibold text-amber-200 mb-2">
            <span>
              {santri.gender} • {santri.programName} • {santri.learningMode} ({santri.meetingsPerWeek ?? 2}x/minggu)
            </span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl">
            Ahlan wa Sahlan, {santri.name}
          </h1>
          <p className="text-xs sm:text-sm text-white/90 mt-1">
            Pembimbing: <strong>{santri.teacherName || "Menunggu Penempatan"}</strong>
            {santri.schedulePreference ? (
              <>
                {" "}
                • Jadwal: <strong>{santri.schedulePreference}</strong>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <a
            href={santri.waGroupUrl}
            target="_blank"
            rel="noreferrer"
            className={`w-full sm:w-auto text-center px-4 py-3 rounded-2xl ${
              isPutra ? "bg-sky-600 hover:bg-sky-500" : "bg-pink-600 hover:bg-pink-500"
            } text-white font-heading font-bold text-xs sm:text-sm shadow-xs transition`}
          >
            Grup WA Santri {santri.gender} ↗
          </a>
          <a
            href="/api/portal/export-rapor?format=pdf"
            download
            className="w-full sm:w-auto text-center px-4 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-heading font-bold text-xs sm:text-sm shadow-gold-glow transition"
          >
            Unduh Rapor PDF
          </a>
          <a
            href="/api/portal/export-rapor?format=xlsx"
            download
            className="w-full sm:w-auto text-center px-4 py-3 rounded-2xl bg-emerald-100 hover:bg-white text-emerald-950 font-heading font-bold text-xs sm:text-sm shadow-xs transition"
          >
            Unduh Rapor Excel
          </a>
        </div>
      </div>

      {/* Online Room Banner */}
      {santri.learningMode === "Online" && (
        <div className="no-print">
          {santri.teacherName && santri.learningLink ? (
            <div className="bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-3xl p-5 sm:p-6 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase text-teal-900 dark:text-teal-200">
                  Ruang Kelas Online Aktif ({santri.onlinePlatform || "Online"})
                </span>
                <p className="font-mono text-xs sm:text-sm font-bold text-blue-700 dark:text-blue-400 mt-1 break-all">
                  {santri.learningLink}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => copyTextWithToast(santri.learningLink, "Link kelas disalin!")}
                  className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 text-xs font-bold"
                >
                  Salin Link
                </button>
                <a
                  href={santri.learningLink}
                  target="_blank"
                  rel="noreferrer"
                  className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold"
                >
                  Masuk Kelas ↗
                </a>
              </div>
            </div>
          ) : (
            <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 rounded-3xl p-5 mb-8 text-xs sm:text-sm text-amber-950 dark:text-amber-200">
              <strong>Link Ruang Kelas Online</strong> akan tampil otomatis setelah Admin menempatkan
              pengajar {isPutra ? "Ustadz" : "Ustadzah"} untuk Anda.
            </div>
          )}
        </div>
      )}

      {/* Main Grid: Rapor Otomatis (7 cols) & Iuran Multi-Bank + Upload Bukti TF (5 cols) */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div
          id="printable-rapor"
          className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-slate-800 shadow-soft-xl"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 pb-5 border-b border-stone-200 dark:border-slate-800">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider theme-accent-text">
                Rapor Perkembangan Otomatis
              </span>
              <h2 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white mt-0.5">
                {santri.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Program: <strong>{santri.programName}</strong> ({santri.meetingsPerWeek ?? 2}x/minggu) • Pembimbing:{" "}
                <strong>{santri.teacherName || "Menunggu Penempatan"}</strong>
              </p>
            </div>
            <span
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border ${autoEval.predikat.badgeClass}`}
            >
              {autoEval.predikat.label}
            </span>
          </div>

          {!autoEval.hasSessions ? (
            <div className="py-10 text-center">
              <p className="font-heading font-bold text-base text-slate-800 dark:text-white">
                Menunggu Penilaian Pertemuan Pertama
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                Begitu pengajar mencatat evaluasi pertemuan, nilai akhir dan indikator rapor Anda
                akan dihitung otomatis oleh sistem dan bisa diunduh dalam PDF maupun Excel.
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
              <div className="mt-6 grid sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl theme-soft-badge border">
                  <span className="text-[11px] font-bold uppercase block">
                    Nilai Akhir Otomatis
                  </span>
                  <span className="font-heading font-extrabold text-3xl mt-1 block">
                    {autoEval.skorAkhir}
                    <span className="text-base font-semibold">/100</span>
                  </span>
                  <span className="text-[11px] font-semibold block mt-0.5">
                    Rata-rata {autoEval.totalSesi} pertemuan
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-sandWarm dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700">
                  <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 block">
                    Kehadiran Sesi
                  </span>
                  <span className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white mt-1 block">
                    {autoEval.totalHadir}/{autoEval.totalSesi}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                    {Math.round((autoEval.totalHadir / autoEval.totalSesi) * 100)}% hadir
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-goldSoft/80 dark:bg-amber-950/60 border border-amber-300/70 dark:border-amber-800">
                  <span className="text-[11px] font-bold uppercase text-amber-900 dark:text-amber-300 block">
                    Pemetaan Awal
                  </span>
                  <span className="font-heading font-extrabold text-xl text-amber-950 dark:text-amber-100 mt-1 block">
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

              <div className="mt-6 space-y-3">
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
                        <span className="theme-primary-text">{val}/100</span>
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

              <div className="mt-6 p-4 rounded-2xl bg-goldSoft/60 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs">
                <span className="font-bold text-amber-950 dark:text-amber-200 block mb-1">
                  Materi Terakhir: {autoEval.materiTerakhir}
                </span>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  &ldquo;{autoEval.catatanTerakhir}&rdquo;
                </p>
              </div>

              <div className="mt-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-3">
                  Riwayat Pertemuan Tercatat ({santri.evaluations.length})
                </h3>
                <div className="space-y-2.5">
                  {santri.evaluations.map((r) => (
                    <div
                      key={r.id}
                      className="p-3.5 rounded-2xl bg-stone-50 dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {r.sessionDate} • {r.material}
                        </span>
                        <p className="text-slate-600 dark:text-slate-300 mt-0.5">{r.notes}</p>
                      </div>
                      <span className="px-2.5 py-1 rounded-xl theme-soft-badge border font-extrabold shrink-0">
                        {r.averageScore}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Column: Iuran Bulanan (Multi-Bank) & Bukti TF */}
        <div className="lg:col-span-5 space-y-6 no-print">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-stone-200 dark:border-slate-800 shadow-soft-xl">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-bold uppercase tracking-wider theme-accent-text">
                Iuran Bulanan
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold theme-soft-badge border">
                {banks.length} Rekening Resmi
              </span>
            </div>
            <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white mb-2">
              Pilihan Rekening Transfer Lembaga
            </h3>

            <div className="space-y-2.5 mb-5">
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
                    <span className="font-mono font-extrabold text-sm theme-primary-text">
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
                      className="text-[11px] font-bold theme-primary-text hover:underline"
                    >
                      Salin No. Rek
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    a.n. <strong className="text-slate-700 dark:text-slate-200">{bank.accountHolder}</strong>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              {santri.invoices.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">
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
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badgeClass}`}>
                          {bill.statusLabel}
                        </span>
                      </div>
                      <p className="font-heading font-extrabold text-base theme-primary-text mb-1">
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
                            className="px-3.5 py-2 rounded-xl theme-primary-bg hover:opacity-95 text-white text-xs font-bold transition"
                          >
                            {bill.proofFileName
                              ? "Upload Ulang Bukti TF"
                              : "Upload Bukti TF"}
                          </button>
                        )}
                        {bill.proofDataUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewInvoice(bill)}
                            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-xs font-semibold"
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
              <span className="font-extrabold">{money(uploadInvoice.amount)}</span>
            </div>

            <div>
              <label
                htmlFor="m-tf-pengirim"
                className="block text-xs font-bold mb-1"
              >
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
                  <span className="font-bold text-xs truncate">{proofName || "Siap dikirim"}</span>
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
                <span className="theme-primary-text font-bold">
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
