"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { jakartaDate, money } from "@/lib/domain";
import { api } from "@/lib/client";
import { BANK_PRESETS, formatWeekdaysLabel, WEEKDAY_OPTIONS } from "@/lib/portal";
import { copyTextWithToast, type PortalDashboardPayload } from "./portal-helpers";
import { PortalModal } from "./portal-modal";

export function PengajarPortal({
  data,
  onRefresh,
}: {
  data: PortalDashboardPayload;
  onRefresh: () => Promise<void>;
}) {
  const teacher = data.pengajar!;
  const isUstadz = teacher.gender === "Putra";
  const isPaid = teacher.salary.status === "SUDAH_DIGAJI";

  const [bankName, setBankName] = useState(teacher.bankName);
  const [bankAccountNumber, setBankAccountNumber] = useState(teacher.bankAccountNumber);
  const [bankAccountHolder, setBankAccountHolder] = useState(teacher.bankAccountHolder);
  const [savingBank, setSavingBank] = useState(false);

  const [studentFilter, setStudentFilter] = useState("all");
  const [proofModalOpen, setProofModalOpen] = useState(false);

  // Jadwal Disepakati Modal
  const [schedStudentId, setSchedStudentId] = useState<string | null>(null);
  const [schedFreq, setSchedFreq] = useState<number>(2);
  const [schedDays, setSchedDays] = useState<number[]>([1, 4]);
  const [schedTime, setSchedTime] = useState("16:00");
  const [savingSched, setSavingSched] = useState(false);

  // Pemetaan Awal Modal
  const [mapStudentId, setMapStudentId] = useState<string | null>(null);
  const [mapAchievement, setMapAchievement] = useState("");
  const [mapScore, setMapScore] = useState(70);
  const [savingMap, setSavingMap] = useState(false);

  // Input Pertemuan Modal
  const [evalModalOpen, setEvalModalOpen] = useState(false);
  const [evalStudentId, setEvalStudentId] = useState("");
  const [evalDate, setEvalDate] = useState(() => jakartaDate());
  const [evalMaterial, setEvalMaterial] = useState("");
  const [evalAttendance, setEvalAttendance] = useState<"Hadir" | "Izin" | "Sakit">("Hadir");
  const [ind0, setInd0] = useState(88);
  const [ind1, setInd1] = useState(86);
  const [ind2, setInd2] = useState(90);
  const [evalNotes, setEvalNotes] = useState("");
  const [savingEval, setSavingEval] = useState(false);

  const selectedEvalStudent = useMemo(
    () => teacher.students.find((s) => s.id === evalStudentId) ?? teacher.students[0],
    [teacher.students, evalStudentId],
  );

  const filteredEvaluations = useMemo(
    () =>
      studentFilter === "all"
        ? teacher.evaluations
        : teacher.evaluations.filter((r) => r.studentId === studentFilter),
    [teacher.evaluations, studentFilter],
  );

  const studentMap = useMemo(
    () => new Map(teacher.students.map((s) => [s.id, s])),
    [teacher.students],
  );

  async function handleSaveBank(e: React.FormEvent) {
    e.preventDefault();
    setSavingBank(true);
    try {
      await api("/api/portal/action", "POST", {
        action: "save-teacher-bank",
        bankName,
        bankAccountNumber,
        bankAccountHolder,
      });
      toast.success("Rekening aktif pengajar berhasil disimpan & terekap ke Admin!");
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan rekening.");
    } finally {
      setSavingBank(false);
    }
  }

  function openScheduleModal(studentId: string) {
    const s = teacher.students.find((item) => item.id === studentId);
    if (!s) return;
    setSchedStudentId(studentId);
    setSchedFreq(s.meetingsPerWeek ?? 2);
    setSchedDays(s.scheduleDays && s.scheduleDays.length > 0 ? s.scheduleDays : [1, 4]);
    setSchedTime(s.scheduleTime || "16:00");
  }

  function toggleSchedDay(dayVal: number) {
    setSchedDays((prev) => {
      const next = prev.includes(dayVal)
        ? prev.filter((d) => d !== dayVal)
        : [...prev, dayVal].sort((a, b) => a - b);
      if (next.length > 0) setSchedFreq(next.length);
      return next;
    });
  }

  async function handleSaveSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!schedStudentId) return;
    if (schedDays.length === 0) {
      toast.error("Pilih minimal 1 hari pertemuan dalam seminggu.");
      return;
    }
    setSavingSched(true);
    try {
      await api("/api/portal/action", "POST", {
        action: "save-santri-schedule",
        studentId: schedStudentId,
        meetingsPerWeek: schedFreq,
        scheduleDays: schedDays,
        scheduleTime: schedTime,
      });
      toast.success("Jadwal belajar disepakati & pengingat otomatis WhatsApp diperbarui!");
      setSchedStudentId(null);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan jadwal.");
    } finally {
      setSavingSched(false);
    }
  }

  function openPemetaan(studentId: string) {
    const s = teacher.students.find((item) => item.id === studentId);
    if (!s) return;
    setMapStudentId(studentId);
    setMapAchievement(s.initialAchievement || "");
    setMapScore(s.initialScore ?? 70);
  }

  async function handleSavePemetaan(e: React.FormEvent) {
    e.preventDefault();
    if (!mapStudentId) return;
    setSavingMap(true);
    try {
      await api("/api/portal/action", "POST", {
        action: "save-pemetaan-awal",
        studentId: mapStudentId,
        initialAchievement: mapAchievement,
        initialScore: mapScore,
      });
      toast.success("Pemetaan awal santri tersimpan!");
      setMapStudentId(null);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan pemetaan.");
    } finally {
      setSavingMap(false);
    }
  }

  function openEvalModal(preselectedId?: string) {
    if (teacher.students.length === 0) {
      toast.error("Anda belum memiliki santri binaan untuk dinilai.");
      return;
    }
    setEvalStudentId(preselectedId || teacher.students[0].id);
    setEvalDate(jakartaDate());
    setEvalMaterial("");
    setEvalAttendance("Hadir");
    setInd0(88);
    setInd1(86);
    setInd2(90);
    setEvalNotes("");
    setEvalModalOpen(true);
  }

  async function handleSaveEval(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEvalStudent) return;
    setSavingEval(true);
    try {
      await api("/api/portal/action", "POST", {
        action: "save-pertemuan",
        studentId: selectedEvalStudent.id,
        sessionDate: evalDate,
        material: evalMaterial,
        attendance: evalAttendance,
        scores: [ind0, ind1, ind2],
        notes: evalNotes,
      });
      toast.success(
        `Pertemuan tersimpan! Nilai akhir rapor ${selectedEvalStudent.name} diperbarui otomatis.`,
      );
      setEvalModalOpen(false);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan evaluasi pertemuan.");
    } finally {
      setSavingEval(false);
    }
  }

  async function handleDeleteEval(id: string) {
    if (!window.confirm("Hapus catatan pertemuan ini? Nilai akhir rapor akan dihitung ulang otomatis.")) {
      return;
    }
    try {
      await api("/api/portal/action", "POST", { action: "delete-pertemuan", id });
      toast.success("Catatan pertemuan dihapus & nilai akhir diperbarui.");
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus catatan.");
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="theme-primary-bg text-white rounded-3xl p-5 sm:p-8 mb-6 shadow-soft-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex flex-wrap items-center gap-2 bg-white/15 px-3 py-1 rounded-full text-xs font-semibold text-amber-200 mb-2">
            <span>{isUstadz ? "Ustadz • Pembina Putra" : "Ustadzah • Pembina Putri"}</span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl">
            Ahlan wa Sahlan, {teacher.name}
          </h1>
          <p className="text-xs sm:text-sm text-white/90 mt-1">
            Evaluasi pertemuan otomatis terhitung ke rapor santri &amp; siap diunduh PDF/Excel.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          {teacher.students.length > 0 && (
            <>
              <a
                href="/api/portal/export-rapor?format=pdf"
                download
                className="w-full sm:w-auto text-center px-4 py-3.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-heading font-bold text-xs sm:text-sm transition"
              >
                Rekap Rapor PDF
              </a>
              <a
                href="/api/portal/export-rapor?format=xlsx"
                download
                className="w-full sm:w-auto text-center px-4 py-3.5 rounded-2xl bg-emerald-100 hover:bg-white text-emerald-950 font-heading font-bold text-xs sm:text-sm transition"
              >
                Rekap Rapor Excel
              </a>
            </>
          )}
          <button
            type="button"
            onClick={() => openEvalModal()}
            className="w-full sm:w-auto px-5 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-heading font-bold text-xs sm:text-sm shadow-gold-glow transition"
          >
            + Catat Evaluasi Pertemuan
          </button>
        </div>
      </div>

      {/* Bank Account & Monthly Payroll */}
      <div className="grid lg:grid-cols-12 gap-5 sm:gap-6 mb-7">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-stone-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <span className="text-[11px] font-bold uppercase theme-primary-text">
                Rekening Gaji
              </span>
              <h2 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                Data Rekening Aktif
              </h2>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                teacher.bankAccountNumber
                  ? "theme-soft-badge border"
                  : "bg-rose-100 text-rose-800"
              }`}
            >
              {teacher.bankAccountNumber ? "Aktif Terdaftar" : "Perlu Diisi"}
            </span>
          </div>

          <form onSubmit={handleSaveBank} className="grid sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label htmlFor="pgj-bank-input" className="block font-bold mb-1">
                Nama Bank *
              </label>
              <input
                id="pgj-bank-input"
                type="text"
                list="pgj-portal-bank-presets"
                required
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="BSI / BCA / Mandiri / BRI..."
                className="w-full px-3 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-semibold"
              />
              <datalist id="pgj-portal-bank-presets">
                {BANK_PRESETS.map((b) => (
                  <option key={b.bankCode} value={b.bankName} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="pgj-rek-input" className="block font-bold mb-1">
                Nomor Rekening Aktif *
              </label>
              <input
                id="pgj-rek-input"
                type="text"
                required
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                placeholder="Masukkan no. rekening"
                className="w-full px-3 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-mono font-bold"
              />
            </div>
            <div>
              <label htmlFor="pgj-an-input" className="block font-bold mb-1">
                Atas Nama *
              </label>
              <input
                id="pgj-an-input"
                type="text"
                required
                value={bankAccountHolder}
                onChange={(e) => setBankAccountHolder(e.target.value)}
                placeholder="Nama pemilik rekening"
                className="w-full px-3 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-semibold"
              />
            </div>
            <div className="sm:col-span-3 flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingBank}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl theme-primary-bg hover:opacity-95 text-white font-bold"
              >
                {savingBank ? "Menyimpan…" : "Simpan Rekening Aktif"}
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-3xl p-6 border border-stone-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-bold uppercase theme-accent-text">
                Gaji / Honor {data.currentPeriodLabel}
              </span>
              <span
                className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                  isPaid
                    ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
                    : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                }`}
              >
                {isPaid ? "✓ Sudah Digaji" : "Belum Digaji"}
              </span>
            </div>
            <p className="font-heading font-extrabold text-2xl theme-primary-text">
              {money(teacher.salary.totalSalary)}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Perhitungan: <strong>{teacher.salary.binaanCount} santri</strong> ×{" "}
              <strong>{money(teacher.salary.ratePerStudent)}</strong>/santri
              {teacher.salary.bonusAmount ? ` + Bonus ${money(teacher.salary.bonusAmount)}` : ""}
            </p>
            {isPaid && teacher.salary.paidDate && (
              <p className="text-xs theme-primary-text font-semibold mt-1">
                Tanggal Transfer Gaji: {teacher.salary.paidDate}
              </p>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-stone-200 dark:border-slate-800 flex items-center justify-between gap-2">
            {teacher.salary.proofDataUrl ? (
              <button
                type="button"
                onClick={() => setProofModalOpen(true)}
                className="w-full py-2.5 px-4 rounded-xl theme-primary-bg text-white text-xs font-bold transition"
              >
                Lihat Bukti Transfer Gaji dari Admin ↗
              </button>
            ) : (
              <span className="text-xs text-slate-400 italic">
                Bukti transfer gaji dari Admin akan tampil di sini setelah ditransfer.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Gender WA Groups */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-stone-200 dark:border-slate-800 mb-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
        <div>
          <span className="text-xs font-bold uppercase theme-primary-text">
            Grup WhatsApp ({isUstadz ? "Putra / Ustadz" : "Putri / Ustadzah"})
          </span>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <a
            href={teacher.waGroupPengajar}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2.5 rounded-xl theme-primary-bg hover:opacity-95 text-white text-xs font-bold transition"
          >
            {isUstadz ? "Grup WA Pengajar Putra" : "Grup WA Pengajar Putri"} ↗
          </a>
          <a
            href={teacher.waGroupSantri}
            target="_blank"
            rel="noreferrer"
            className={`px-4 py-2.5 rounded-xl ${
              isUstadz ? "bg-sky-700 hover:bg-sky-800" : "bg-pink-700 hover:bg-pink-800"
            } text-white text-xs font-bold transition`}
          >
            {isUstadz ? "Grup WA Santri Putra" : "Grup WA Santri Putri"} ↗
          </a>
        </div>
      </div>

      {/* Santri Binaan Cards */}
      <h2 className="font-heading font-bold text-xl text-slate-900 dark:text-white mb-4">
        Santri Binaan &amp; Nilai Akhir Otomatis ({teacher.students.length})
      </h2>
      {teacher.students.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-stone-200 dark:border-slate-800 text-center mb-8">
          <p className="font-heading font-bold text-base text-slate-800 dark:text-white">
            Belum ada santri {teacher.gender} yang ditempatkan ke akun Anda
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Admin akan menempatkan santri {teacher.gender} pada dashboard Admin.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
          {teacher.students.map((s) => (
            <div
              key={s.id}
              className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-stone-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold theme-soft-badge border">
                    {s.programName}
                  </span>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    {s.learningMode} • {s.meetingsPerWeek ?? 2}x/mg
                  </span>
                </div>
                <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                  {s.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {s.schedulePreference || "Jadwal fleksibel"}
                </p>

                <div className="mt-3 p-3.5 rounded-2xl bg-sandWarm dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-300 font-semibold">
                      Nilai Akhir Otomatis:
                    </span>
                    <span className="font-heading font-extrabold text-base theme-primary-text">
                      {s.autoEval.hasSessions ? `${s.autoEval.skorAkhir}/100` : "Belum ada sesi"}
                    </span>
                  </div>
                  {s.autoEval.hasSessions && (
                    <span className="text-[11px] font-bold theme-accent-text block mt-0.5">
                      {s.autoEval.predikat.label} ({s.autoEval.totalSesi} pertemuan)
                    </span>
                  )}
                </div>

                {s.learningMode === "Online" && s.learningLink && (
                  <div className="mt-3 p-3 rounded-xl bg-teal-50/80 dark:bg-slate-800 border border-teal-200 dark:border-slate-700 text-xs">
                    <span className="font-bold text-teal-950 dark:text-teal-200 block mb-1">
                      Link Kelas ({s.onlinePlatform || "Online"}):
                    </span>
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={s.learningLink}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 dark:text-blue-400 font-semibold underline truncate"
                      >
                        {s.learningLink}
                      </a>
                      <button
                        type="button"
                        onClick={() => copyTextWithToast(s.learningLink, "Link kelas disalin!")}
                        className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-teal-300 dark:border-slate-600 text-[11px] font-bold shrink-0"
                      >
                        Salin
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-stone-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openEvalModal(s.id)}
                    className="px-3 py-2 rounded-xl theme-primary-bg text-white text-xs font-bold"
                  >
                    + Evaluasi
                  </button>
                  <button
                    type="button"
                    onClick={() => openScheduleModal(s.id)}
                    className="px-2.5 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200 border border-sky-200 dark:border-sky-800 text-xs font-bold"
                  >
                    Jadwal
                  </button>
                  <button
                    type="button"
                    onClick={() => openPemetaan(s.id)}
                    className="px-2.5 py-2 rounded-xl bg-goldSoft dark:bg-amber-950/70 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-800 text-xs font-bold"
                  >
                    Pemetaan
                  </button>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <a
                    href={`/api/portal/export-rapor?format=pdf&studentId=${encodeURIComponent(s.id)}`}
                    download
                    className="flex-1 text-center py-1.5 rounded-lg bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 text-slate-700 dark:text-slate-200 font-bold transition"
                  >
                    Rapor PDF
                  </a>
                  <a
                    href={`/api/portal/export-rapor?format=xlsx&studentId=${encodeURIComponent(s.id)}`}
                    download
                    className="flex-1 text-center py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 font-bold transition"
                  >
                    Rapor Excel
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Session Evaluations History */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
              Riwayat Evaluasi Pertemuan Santri Binaan
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Setiap sesi otomatis mengupdate nilai akhir rapor santri.
            </p>
          </div>
          <select
            aria-label="Filter santri binaan"
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs font-bold"
          >
            <option value="all">Semua Santri Binaan ({teacher.evaluations.length})</option>
            {teacher.students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="divide-y divide-stone-200 dark:divide-slate-800">
          {filteredEvaluations.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Belum ada catatan pertemuan untuk filter ini.
            </div>
          ) : (
            filteredEvaluations.map((r) => {
              const s = studentMap.get(r.studentId);
              const inds = r.indicatorScores;
              const labels = s?.indicators ?? [
                "Indikator 1",
                "Indikator 2",
                "Indikator 3",
              ];
              return (
                <div
                  key={r.id}
                  className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-heading font-bold text-sm text-slate-900 dark:text-white">
                        {s?.name || "Santri"}
                      </span>
                      {s?.programName && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold theme-soft-badge border">
                          {s.programName}
                        </span>
                      )}
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        • {r.sessionDate} • {r.attendance}
                      </span>
                    </div>
                    <p className="text-sm font-semibold theme-primary-text">{r.material}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {labels[0]}: <strong>{inds[0]}</strong> • {labels[1]}:{" "}
                      <strong>{inds[1]}</strong> • {labels[2]}: <strong>{inds[2]}</strong>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      &ldquo;{r.notes}&rdquo;
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">
                        Rata Sesi
                      </span>
                      <span className="font-heading font-extrabold text-xl theme-accent-text">
                        {r.averageScore}/100
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteEval(r.id)}
                      className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-600 text-rose-700 dark:text-rose-200 hover:text-white text-xs font-bold transition"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Jadwal Disepakati Modal */}
      <PortalModal
        open={Boolean(schedStudentId)}
        onOpenChange={(open) => {
          if (!open) setSchedStudentId(null);
        }}
        title={`Jadwal Disepakati & Pengingat WA — ${studentMap.get(schedStudentId ?? "")?.name ?? ""}`}
      >
        <form onSubmit={handleSaveSchedule} className="space-y-4 text-sm">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Atur hari dan jam belajar yang telah disepakati bersama santri. Sistem akan mengirim pengingat otomatis WhatsApp pada hari tersebut.
          </p>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="m-sched-freq" className="block text-xs font-bold mb-1">
                Frekuensi Pertemuan / Minggu *
              </label>
              <select
                id="m-sched-freq"
                value={schedFreq}
                onChange={(e) => setSchedFreq(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-bold text-xs"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>
                    {n}x Pertemuan / Minggu
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="m-sched-time" className="block text-xs font-bold mb-1">
                Jam Mulai (WIB) *
              </label>
              <input
                id="m-sched-time"
                type="time"
                required
                value={schedTime}
                onChange={(e) => setSchedTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-bold text-xs"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold mb-1.5">Hari Pertemuan Disepakati *</span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_OPTIONS.map((w) => {
                const active = schedDays.includes(w.value);
                return (
                  <button
                    key={w.value}
                    type="button"
                    onClick={() => toggleSchedDay(w.value)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      active
                        ? "theme-primary-bg text-white border-transparent"
                        : "bg-sandWarm dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-stone-300 dark:border-slate-700"
                    }`}
                  >
                    {w.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Preview: <strong>{formatWeekdaysLabel(schedDays) || "-"}, {schedTime} WIB ({schedFreq}x/minggu)</strong>
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSchedStudentId(null)}
              className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingSched}
              className="px-5 py-2 rounded-xl theme-primary-bg text-white text-xs font-bold"
            >
              {savingSched ? "Menyimpan…" : "Simpan Jadwal"}
            </button>
          </div>
        </form>
      </PortalModal>

      {/* Pemetaan Awal Modal */}
      <PortalModal
        open={Boolean(mapStudentId)}
        onOpenChange={(open) => {
          if (!open) setMapStudentId(null);
        }}
        title={`Pemetaan Capaian Awal — ${studentMap.get(mapStudentId ?? "")?.name ?? ""}`}
      >
        <form onSubmit={handleSavePemetaan} className="space-y-4 text-sm">
          <div>
            <label htmlFor="m-peta-capaian" className="block text-xs font-bold mb-1">
              Capaian Awal Sebelum Program *
            </label>
            <input
              id="m-peta-capaian"
              type="text"
              required
              value={mapAchievement}
              onChange={(e) => setMapAchievement(e.target.value)}
              placeholder="Contoh: Iqra Jilid 2 / Juz 30 QS. An-Naba ayat 1-15"
              className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
            />
          </div>
          <div>
            <label htmlFor="m-peta-skor" className="block text-xs font-bold mb-1">
              Skor Pemetaan Awal (0 - 100) *
            </label>
            <input
              id="m-peta-skor"
              type="number"
              min={0}
              max={100}
              required
              value={mapScore}
              onChange={(e) => setMapScore(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-bold"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMapStudentId(null)}
              className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingMap}
              className="px-5 py-2 rounded-xl theme-primary-bg text-white text-xs font-bold"
            >
              {savingMap ? "Menyimpan…" : "Simpan Pemetaan Awal"}
            </button>
          </div>
        </form>
      </PortalModal>

      {/* Catat Evaluasi Pertemuan Modal */}
      <PortalModal
        open={evalModalOpen}
        onOpenChange={setEvalModalOpen}
        title="Catat Evaluasi Pertemuan"
      >
        {selectedEvalStudent && (
          <form onSubmit={handleSaveEval} className="space-y-4 text-sm">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="m-rkp-santri" className="block text-xs font-bold mb-1">
                  Santri Binaan *
                </label>
                <select
                  id="m-rkp-santri"
                  value={selectedEvalStudent.id}
                  onChange={(e) => setEvalStudentId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-bold"
                >
                  {teacher.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.programName})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="m-rkp-tanggal" className="block text-xs font-bold mb-1">
                  Tanggal Pertemuan *
                </label>
                <input
                  id="m-rkp-tanggal"
                  type="date"
                  required
                  value={evalDate}
                  onChange={(e) => setEvalDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="m-rkp-materi" className="block text-xs font-bold mb-1">
                  Materi / Target Pertemuan *
                </label>
                <input
                  id="m-rkp-materi"
                  type="text"
                  required
                  value={evalMaterial}
                  onChange={(e) => setEvalMaterial(e.target.value)}
                  placeholder="Contoh: Juz 30 — QS. An-Naba ayat 1-25"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label htmlFor="m-rkp-hadir" className="block text-xs font-bold mb-1">
                  Kehadiran *
                </label>
                <select
                  id="m-rkp-hadir"
                  value={evalAttendance}
                  onChange={(e) =>
                    setEvalAttendance(e.target.value as "Hadir" | "Izin" | "Sakit")
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-semibold"
                >
                  <option value="Hadir">Hadir</option>
                  <option value="Izin">Izin</option>
                  <option value="Sakit">Sakit</option>
                </select>
              </div>
            </div>

            <div className="p-4 rounded-2xl theme-soft-badge border space-y-3">
              <span className="text-xs font-bold uppercase block">
                3 Indikator Penilaian Program (Skor 0–100 → Otomatis Masuk Rapor)
              </span>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="m-rkp-ind0" className="block text-[11px] font-bold mb-1">
                    {selectedEvalStudent.indicators[0]} *
                  </label>
                  <input
                    id="m-rkp-ind0"
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={ind0}
                    onChange={(e) => setInd0(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 font-bold"
                  />
                </div>
                <div>
                  <label htmlFor="m-rkp-ind1" className="block text-[11px] font-bold mb-1">
                    {selectedEvalStudent.indicators[1]} *
                  </label>
                  <input
                    id="m-rkp-ind1"
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={ind1}
                    onChange={(e) => setInd1(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 font-bold"
                  />
                </div>
                <div>
                  <label htmlFor="m-rkp-ind2" className="block text-[11px] font-bold mb-1">
                    {selectedEvalStudent.indicators[2]} *
                  </label>
                  <input
                    id="m-rkp-ind2"
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={ind2}
                    onChange={(e) => setInd2(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 font-bold"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="m-rkp-catatan" className="block text-xs font-bold mb-1">
                Catatan Evaluasi &amp; Saran untuk Orang Tua / Santri *
              </label>
              <textarea
                id="m-rkp-catatan"
                rows={2}
                required
                value={evalNotes}
                onChange={(e) => setEvalNotes(e.target.value)}
                placeholder="Tuliskan progres bacaan/hafalan serta saran latihan di rumah..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEvalModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEval}
                className="px-5 py-2.5 rounded-xl theme-primary-bg text-white text-xs font-bold"
              >
                {savingEval ? "Menyimpan…" : "Simpan & Hitung Nilai Akhir"}
              </button>
            </div>
          </form>
        )}
      </PortalModal>

      {/* Bukti Gaji Modal */}
      <PortalModal
        open={proofModalOpen}
        onOpenChange={setProofModalOpen}
        title={`Bukti Transfer Gaji — ${teacher.name}`}
      >
        <div className="space-y-4 text-sm">
          <div className="p-4 rounded-2xl bg-sandWarm dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs space-y-1">
            <p>
              <strong>Periode:</strong> {data.currentPeriodLabel} • Status:{" "}
              <strong className="theme-primary-text">{teacher.salary.statusLabel}</strong>
            </p>
            <p>
              <strong>Total Diterima:</strong>{" "}
              <span className="font-bold theme-primary-text">
                {money(teacher.salary.totalSalary)}
              </span>{" "}
              ({teacher.salary.binaanCount} santri × {money(teacher.salary.ratePerStudent)})
            </p>
            <p>
              <strong>Tanggal Transfer:</strong> {teacher.salary.paidDate || "-"}{" "}
              {teacher.salary.proofUploadedAt ? `(${teacher.salary.proofUploadedAt})` : ""}
            </p>
            <p>
              <strong>Catatan Admin:</strong> {teacher.salary.adminNote || "-"}
            </p>
          </div>
          {teacher.salary.proofDataUrl && (
            <div className="rounded-2xl overflow-hidden border border-stone-300 dark:border-slate-700 bg-stone-100 dark:bg-slate-800 p-3 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={teacher.salary.proofDataUrl}
                alt="Bukti Transfer Gaji"
                className="max-h-96 mx-auto rounded-xl object-contain"
              />
            </div>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setProofModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              Tutup
            </button>
          </div>
        </div>
      </PortalModal>
    </div>
  );
}
