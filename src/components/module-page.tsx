"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from "@tanstack/react-table";
import { useForm } from "react-hook-form";
import { DayPicker } from "react-day-picker";
import { id as idLocale } from "react-day-picker/locale";
import {
  Plus,
  Search,
  Download,
  Upload,
  CalendarDays,
  List,
  Check,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import {
  type Actor,
  money,
  dateLabel,
  timeLabel,
  jakartaDate,
  indicators,
} from "@/lib/domain";
import { modules, labels, type Field } from "@/lib/modules";
import { api } from "@/lib/client";
import { studentMapsHref } from "@/lib/portal";
import {
  generateTemporaryPassword,
  saveWelcomeDraft,
  type WelcomeAccountInfo,
} from "@/lib/welcome-draft";
import { Button } from "./ui/button";
import { PasswordInput } from "./ui/password-input";
import { Dialog } from "./ui/dialog";
import { AccountShareBanner } from "./account-share-banner";
import { AttendanceForm } from "./attendance-form";
import { ReminderPreview } from "./reminder-preview";
type Row = Record<string, unknown>;
const monetaryColumns = new Set(["amount", "paid", "remaining", "monthly_fee"]);
const archiveModules = [
  "pengguna",
  "santri",
  "pengajar",
  "wali",
  "program",
  "paket",
  "kelas",
  "rekening",
  "template",
];
type Confirmation = {
  title: string;
  description: string;
  run: (data: FormData) => Promise<unknown>;
  kind?: "password" | "reschedule" | "period";
};
const toLabel = (s: unknown) => String(s ?? "—").replaceAll("_", " ");
export function Status({ value }: { value: unknown }) {
  const v = String(value);
  const good = [
    "AKTIF",
    "LULUS",
    "HADIR",
    "PUBLISHED",
    "VERIFIED",
    "LUNAS",
    "SENT",
    "DELIVERED",
    "SELESAI",
    "DITERIMA",
  ];
  const bad = ["ALFA", "FAILED", "REJECTED", "DIBATALKAN", "JATUH_TEMPO", "DITOLAK"];
  return (
    <span
      className={`tag ${good.includes(v) ? "success" : bad.includes(v) ? "danger" : "warning"}`}
    >
      {toLabel(v)}
    </span>
  );
}
function valueCell(key: string, value: unknown) {
  if (value && typeof value === "object")
    return <span className="text-xs break-words">{JSON.stringify(value)}</span>;
  if (value === null || value === undefined || value === "")
    return <span className="muted">—</span>;
  if (typeof value === "boolean")
    return (
      <span className={`tag ${value ? "success" : ""}`}>
        {value ? "Ya" : "Tidak"}
      </span>
    );
  if (["amount", "paid", "remaining", "monthly_fee"].includes(key))
    return money(Number(value));
  if (key === "status") return <Status value={value} />;
  if (
    [
      "starts_at",
      "ends_at",
      "paid_at",
      "published_at",
      "scheduled_at",
      "created_at",
    ].includes(key)
  )
    return (
      <span className="whitespace-nowrap">
        {dateLabel(String(value))}
        <small className="block text-slate-600">
          {timeLabel(String(value))} WIB
        </small>
      </span>
    );
  if (
    ["start_date", "due_date", "date", "period_start", "period_end"].includes(
      key,
    )
  )
    return dateLabel(String(value));
  return (
    <span className="line-clamp-2" title={String(value)}>
      {toLabel(value)}
    </span>
  );
}
function FormEditor({
  moduleKey,
  initial,
  ruleId,
  defaults,
  createAccount = false,
  onSaved,
  onCancel,
}: {
  moduleKey: string;
  initial: Row | null;
  ruleId?: string;
  defaults?: Row;
  createAccount?: boolean;
  onSaved: (
    id?: string,
    extra?: { account?: WelcomeAccountInfo; approvedApplicant?: { id: string; name: string } | null },
  ) => void;
  onCancel: () => void;
}) {
  const meta = modules[moduleKey];
  const fields = useMemo<Field[]>(() => {
    if (!createAccount) return meta.fields;
    const account: Field[] = [
      { key: "account_name", label: "Nama lengkap", required: true },
      { key: "account_username", label: "Username untuk login", required: true, hint: "3–50 karakter: huruf, angka, titik, garis bawah atau strip." },
      { key: "account_password", label: "Password akun", type: "password", required: true, hint: "Minimal 5 karakter. Pengguna langsung masuk ke dashboard tanpa wajib ganti password." },
      { key: "must_change_password", label: "Wajibkan ganti password saat masuk pertama", type: "checkbox" },
      { key: "account_email", label: "Email (opsional)", type: "email" },
    ];
    const relations: Field[] = moduleKey === "santri"
      ? [
          { key: "teacher_id", label: "Pengajar pembimbing (opsional)", type: "select", source: "pengajar" },
          { key: "parent_id", label: "Akun wali yang sudah terdaftar (opsional)", type: "select", source: "wali", hint: "Boleh dikosongkan. Akun wali bisa dibuat sesudahnya." },
        ]
      : [{ key: "student_id", label: "Hubungkan ke santri (opsional)", type: "select", source: "santri" }];
    if (moduleKey !== "santri") account.push({ key: "account_whatsapp", label: "Nomor WhatsApp" });
    return [...account, ...meta.fields.filter((f) => f.key !== "user_id"), ...relations];
  }, [createAccount, meta, moduleKey]);
  const [paymentRequestId] = useState(() => crypto.randomUUID());
  const [options, setOptions] = useState<Record<string, Row[]>>({}),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const initialValues: Row = Object.fromEntries(
    fields.map((f) => [
      f.key,
      (initial && f.type === "datetime-local" && initial[f.key] ? new Date(Date.parse(String(initial[f.key])) + 7 * 3600000).toISOString().slice(0, 16) : initial?.[f.key]) ?? defaults?.[f.key] ??
        (!initial && f.key === "start_date" ? jakartaDate() : undefined) ??
        (!initial && moduleKey === "santri" && f.key === "status" ? "AKTIF" : undefined) ??
        (!initial && moduleKey === "jurnal" && f.key === "status" ? "DRAFT" : undefined) ??
        (!initial && moduleKey === "tagihan" && f.key === "period" ? jakartaDate().slice(0, 7) : undefined) ??
        (!initial && moduleKey === "pembayaran" && f.key === "paid_at" ? new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 16) : undefined) ??
        f.default ??
        (f.type === "checkbox"
          ? false
          : f.type === "multiselect"
            ? []
            : f.type === "json"
              ? {}
              : ""),
    ]),
  );
  if (
    initialValues.parameter_keys &&
    Array.isArray(initialValues.parameter_keys)
  )
    initialValues.parameter_keys = initialValues.parameter_keys.join(",");
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { isSubmitting },
  } = useForm<Row>({ defaultValues: initialValues });
  const reading = watch("reading_type");
  const sessionId = watch("session_id");
  const [participantSearch, setParticipantSearch] = useState("");
  const [roster, setRoster] = useState<{ session: string; rows: Row[]; error?: string } | null>(null);
  useEffect(() => {
    if (moduleKey !== "jurnal" || initial || !sessionId) return;
    let live = true;
    api(`/api/lessons/${sessionId}`).then((result) => {
      if (live) setRoster({ session: String(sessionId), rows: result.rows as Row[] });
    }).catch(() => {
      if (live) setRoster({ session: String(sessionId), rows: [], error: "Peserta belum dapat dimuat. Pilih ulang pertemuan." });
    });
    return () => { live = false; };
  }, [moduleKey, initial, sessionId]);
  useEffect(() => {
    let alive = true;
    const sources = [
      ...new Set(fields.map((f) => f.source).filter(Boolean)),
    ] as string[];
    Promise.all(
      sources.map(
        async (source) =>
          [source, (await api(`/api/data/${source}?options=1`)).rows] as const,
      ),
    )
      .then((entries) => {
        if (alive) {
          setOptions(Object.fromEntries(entries));
          if (!initial && moduleKey === "pembayaran" && defaults?.invoice_id) {
            const invoice = Object.fromEntries(entries).tagihan?.find((row: Row) => String(row.id) === String(defaults.invoice_id));
            if (invoice && Number(invoice.remaining) > 0) setValue("amount", Number(invoice.remaining));
          }
          setLoading(false);
        }
      })
      .catch((e) => {
        if (alive) {
          setError(e.message);
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [fields, initial, moduleKey, defaults, setValue]);
  function renderField(field: Field) {
    if (
      moduleKey === "pengguna" &&
      initial &&
      ["password", "role"].includes(field.key)
    )
      return null;
    if (moduleKey === "jurnal") {
      if (
        ["iqra_volume", "page_start", "page_end"].includes(field.key) &&
        reading !== "IQRA"
      )
        return null;
      if (
        ["surah", "juz", "ayah_start", "ayah_end"].includes(field.key) &&
        !["QURAN", "TAHFIDZ"].includes(String(reading))
      )
        return null;
    }
    if (field.key === "student_ids") {
      const selected = ((watch(field.key) as unknown[] | undefined) ?? []).map(String);
      const candidates = (options.santri ?? []).filter((row) => row.status === "AKTIF" || selected.includes(String(row.id)));
      const visible = candidates.filter((row) => selected.includes(String(row.id)) || String(row.name ?? "").toLowerCase().includes(participantSearch.toLowerCase())).sort((a,b) => Number(selected.includes(String(b.id))) - Number(selected.includes(String(a.id)))).slice(0, Math.max(40, selected.length));
      return (
        <fieldset key={field.key} className="field full">
          <legend>Peserta mengaji *</legend>
          <input aria-label="Cari peserta mengaji" value={participantSearch} onChange={(e) => setParticipantSearch(e.target.value)} placeholder="Cari nama santri" />
          <p className="text-sm">{selected.length} peserta dipilih. Centang nama santri yang mengikuti jadwal ini.</p>
          <div className="participant-options">
            {visible.map((row) => {
              const id = String(row.id);
              const checked = selected.includes(id);
              return <label key={id} className="check-field">
                <input type="checkbox" checked={checked} onChange={() => setValue(field.key, checked ? selected.filter((v) => v !== id) : [...selected, id])} />
                <span>{String(row.name ?? row.id)}</span>
              </label>;
            })}
            {!visible.length && <p>Tidak ada santri yang sesuai.</p>}
          </div>
          {candidates.length > visible.length && <small>Gunakan pencarian untuk menemukan santri lainnya.</small>}
        </fieldset>
      );
    }
    if (field.key === "weekdays") {
      const selected = (watch(field.key) as (string | number)[] | undefined) ?? [];
      return (
        <fieldset key={field.key} className="field full">
          <legend>Hari mengaji (pilih satu atau lebih) *</legend>
          <div className="weekday-options">
            {field.options?.map((option) => {
              const [value, label] = option.split("|");
              const checked = selected.map(String).includes(value);
              return <label key={value} className="check-field">
                <input type="checkbox" checked={checked} onChange={() => setValue(field.key, checked ? selected.filter((v) => String(v) !== value) : [...selected, value])} />
                <span>{label}</span>
              </label>;
            })}
          </div>
        </fieldset>
      );
    }
    const journalStudent = moduleKey === "jurnal" && !initial && field.key === "student_id";
    const full = ["textarea", "multiselect", "json"].includes(field.type ?? "");
    if (field.type === "checkbox")
      return (
        <label className="check-field" key={field.key}>
          <input type="checkbox" {...register(field.key)} />
          <span>
            {field.label}
            {field.hint && (
              <small className="block text-slate-500">{field.hint}</small>
            )}
          </span>
        </label>
      );
    if (field.type === "json")
      return (
        <div className="field full" key={field.key}>
          <span>{field.label}</span>
          <div className="scores-grid">
            {indicators.map((indicator) => (
              <label key={indicator}>
                {toLabel(indicator)}
                <select
                  aria-label={indicator}
                  {...register(`${field.key}.${indicator}`)}
                >
                  <option value="">—</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <small>Kosongkan indikator yang tidak dinilai.</small>
        </div>
      );
    if (field.type === "password") {
      const passwordFieldId = `field-${moduleKey}-${field.key}`;
      return (
        <div key={field.key} className="field">
          <label htmlFor={passwordFieldId}>
            {field.label}
            {field.required && <span className="text-cyan-700"> *</span>}
          </label>
          <PasswordInput
            id={passwordFieldId}
            {...register(field.key)}
            required={field.required}
            maxLength={72}
            minLength={5}
            autoComplete="new-password"
          />
          {field.key === "account_password" && (
            <div style={{ marginTop: "4px" }}>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setValue("account_password", generateTemporaryPassword(), { shouldValidate: true })}
              >
                Buat password acak
              </Button>
            </div>
          )}
          {field.hint && <small>{field.hint}</small>}
        </div>
      );
    }
    return (
      <label key={field.key} className={`field ${full ? "full" : ""}`}>
        <span>
          {field.label}
          {field.required && <span className="text-cyan-700"> *</span>}
        </span>
        {field.type === "textarea" ? (
          <textarea
            {...register(field.key)}
            required={field.required}
            maxLength={5000}
          />
        ) : field.type === "select" || field.type === "multiselect" ? (
          <select
            multiple={field.type === "multiselect"}
            required={field.required}
            disabled={journalStudent && (!sessionId || roster?.session !== String(sessionId) || Boolean(roster?.error))}
            {...register(field.key, { onChange: (event) => {
              if (moduleKey === "jurnal" && !initial && field.key === "session_id") setValue("student_id", "");
              if (!initial && moduleKey === "pembayaran" && field.key === "invoice_id") {
                const invoice = options.tagihan?.find((row) => String(row.id) === event.target.value);
                if (invoice && Number(invoice.remaining) > 0) setValue("amount", Number(invoice.remaining));
              }
              if (!initial && moduleKey === "santri" && field.key === "package_id") {
                const pack = options.paket?.find((row) => String(row.id) === event.target.value);
                if (pack) setValue("monthly_fee", Number(pack.monthly_fee));
              }
            } })}
          >
            {field.type !== "multiselect" && (
              <option value="">Pilih {field.label.toLowerCase()}</option>
            )}
            {field.options?.map((opt) => {
              const [value, label] = opt.split("|");
              return (
                <option key={value} value={value}>
                  {label ?? toLabel(value)}
                </option>
              );
            })}
            {field.source &&
              (journalStudent ? (roster && roster.session === String(sessionId) ? roster.rows.map((row): Row => ({ ...row, id: row.student_id })) : []) : options[field.source])?.map((row) => (
                <option value={String(row.id)} key={String(row.id)}>
                  {String(
                    row.name ??
                      row.student_name ??
                      row.title ??
                      row.program_name ??
                      row.number ??
                      row.id,
                  )}
                  {row.starts_at
                    ? ` · ${dateLabel(String(row.starts_at))} ${timeLabel(String(row.starts_at))}`
                    : row.number && field.source === "tagihan"
                      ? ` · ${row.number} · ${money(Number(row.remaining))}`
                      : row.period_start
                        ? ` · ${row.period_start}`
                        : ""}
                </option>
              ))}
          </select>
        ) : (
          <input
            type={field.type ?? "text"}
            {...register(field.key)}
            required={field.required}
            min={field.type === "number" ? 0 : undefined}
            step={field.type === "number" ? 1 : undefined}
          />
        )}
        {journalStudent && <small>{!sessionId ? "Pilih pertemuan terlebih dahulu." : !roster || roster.session !== String(sessionId) ? "Memuat peserta…" : roster.error ?? "Hanya peserta pertemuan ini yang ditampilkan."}</small>}
        {field.hint && <small>{field.hint}</small>}
        {field.type === "multiselect" && (
          <small>
            Pilih satu atau beberapa opsi (Ctrl/⌘ untuk pilihan jamak pada
            desktop).
          </small>
        )}
      </label>
    );
  }
  return (
    <form
      onSubmit={handleSubmit(async (values) => {
        setError("");
        const data: Row = { ...values };
        for (const field of fields) {
          const v = data[field.key];
          if (field.type === "number")
            data[field.key] = v === "" ? null : Number(v);
          else if (field.type === "datetime-local")
            data[field.key] = new Date(`${v}:00+07:00`).toISOString();
          else if (field.type === "json")
            data[field.key] = Object.fromEntries(
              Object.entries(v as Row).map(([k, s]) => [
                k,
                s === "" || s === null ? null : Number(s),
              ]),
            );
          else if (v === "" && !field.required) data[field.key] = null;
        }
        if (moduleKey === "jadwal") {
          data.weekdays = (data.weekdays as string[]).map(Number);
          if (!(data.weekdays as number[]).length || !(data.student_ids as string[]).length) {
            setError("Pilih minimal satu hari mengaji dan satu peserta.");
            return;
          }
        }
        if (moduleKey === "template")
          data.parameter_keys = String(data.parameter_keys ?? "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        if (moduleKey === "pembayaran") data.idempotency_key = initial?.idempotency_key ?? paymentRequestId;
        try {
          let savedId: string | undefined;
          let createdAccount: WelcomeAccountInfo | undefined;
          if (createAccount) {
            const result = await api(`/api/data/${moduleKey}?register=1`, "POST", {
              account: { name: data.account_name, username: data.account_username, password: data.account_password, email: data.account_email, whatsapp: data.account_whatsapp },
              profile: Object.fromEntries(meta.fields.filter((f) => f.key !== "user_id").map((f) => [f.key, data[f.key]])),
              must_change_password: Boolean(data.must_change_password),
              teacher_id: data.teacher_id, parent_id: data.parent_id, student_id: data.student_id,
              application_id: moduleKey === "santri" && defaults?.application_id ? String(defaults.application_id) : undefined,
            });
            savedId = String(result.id);
            createdAccount = {
              id: savedId,
              roleLabel: moduleKey === "santri" ? "Santri" : moduleKey === "pengajar" ? "Pengajar" : "Orang tua & wali",
              name: String(data.account_name ?? ""),
              username: String(data.account_username ?? ""),
              password: String(data.account_password ?? ""),
              whatsapp: String(moduleKey === "santri" ? data.whatsapp ?? "" : data.account_whatsapp ?? "").trim() || null,
            };
            saveWelcomeDraft(createdAccount);
          } else {
            const newPw =
              ["santri", "pengajar", "wali"].includes(moduleKey) &&
              initial &&
              typeof data.new_password === "string"
                ? data.new_password.trim()
                : "";
            if (data.new_password === "") delete data.new_password;
            if (!newPw) delete data.must_change_password;
            await api(
              ruleId ? `/api/schedule-rules/${ruleId}` : `/api/data/${moduleKey}`,
              initial ? "PATCH" : "POST",
              initial && !ruleId ? { id: initial.id, data } : data,
            );
            if (newPw && initial?.id) {
              createdAccount = {
                id: String(initial.id),
                roleLabel:
                  moduleKey === "santri"
                    ? "Santri"
                    : moduleKey === "pengajar"
                      ? "Pengajar"
                      : "Orang tua & wali",
                name: String(initial.name ?? ""),
                username: String(initial.username ?? ""),
                password: newPw,
                whatsapp: String(data.whatsapp ?? initial.whatsapp ?? "").trim() || null,
              };
              saveWelcomeDraft(createdAccount);
            }
          }
          toast.success("Data berhasil disimpan");
          const approvedApplicant =
            moduleKey === "pendaftar" &&
            initial?.id &&
            data.status === "DITERIMA" &&
            !initial.account_student_id
              ? { id: String(initial.id), name: String(data.name ?? initial.name ?? "") }
              : null;
          onSaved(savedId, { account: createdAccount, approvedApplicant });
        } catch (e) {
          setError(e instanceof Error ? e.message : "Gagal menyimpan");
        }
      })}
    >
      {loading ? (
        <div className="skeleton mt-6" />
      ) : (
        createAccount ? (
          <>
            <h3 className="form-section-title">1. Identitas & akun login</h3>
            <div className="form-grid">{fields.filter((f) => f.key.startsWith("account_")).map(renderField)}</div>
            <h3 className="form-section-title">2. Profil {moduleKey === "wali" ? "orang tua / wali" : moduleKey}</h3>
            <div className="form-grid">{fields.filter((f) => !f.key.startsWith("account_") && !["teacher_id", "parent_id", "student_id"].includes(f.key)).map(renderField)}</div>
            <h3 className="form-section-title">3. Hubungkan pengguna (opsional)</h3>
            <div className="form-grid">{fields.filter((f) => ["teacher_id", "parent_id", "student_id"].includes(f.key)).map(renderField)}</div>
          </>
        ) : moduleKey === "jurnal" ? (
          <>
            <h3 className="form-section-title">1. Pertemuan & kehadiran</h3>
            <div className="form-grid">{fields.filter((f) => ["session_id", "student_id", "attendance", "attendance_notes"].includes(f.key)).map(renderField)}</div>
            <h3 className="form-section-title">2. Bacaan & perkembangan</h3>
            <div className="form-grid">{fields.filter((f) => ["material", "reading_type", "iqra_volume", "page_start", "page_end", "surah", "juz", "ayah_start", "ayah_end", "last_reading", "category"].includes(f.key)).map(renderField)}</div>
            <details className="workflow-extra" open={initial ? true : undefined}>
              <summary>Catatan tambahan & penilaian (opsional)</summary>
              <div className="form-grid">{fields.filter((f) => ["memorization", "tajwid", "mistakes", "improvement", "homework", "next_target", "scores"].includes(f.key)).map(renderField)}</div>
            </details>
            <h3 className="form-section-title">3. Simpan catatan</h3>
            <p className="text-sm">Draft hanya terlihat oleh pengelola dan pengajar. Published dapat dilihat santri dan wali.</p>
            <div className="form-grid">{fields.filter((f) => f.key === "status").map(renderField)}</div>
          </>
        ) : (
          <>
            <div className="form-grid">{fields.map(renderField)}</div>
            {["santri", "pengajar", "wali"].includes(moduleKey) &&
              Boolean(initial) &&
              typeof initial?.username === "string" && (
              <>
                <h3 className="form-section-title">Keamanan & password akun</h3>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "12px 24px",
                    padding: "10px 14px",
                    marginBottom: "14px",
                    background: "var(--surface-muted, #f8fafc)",
                    border: "1px solid var(--line)",
                    borderRadius: "8px",
                    fontSize: "0.875rem",
                  }}
                >
                  <div>
                    <span style={{ color: "var(--muted)", display: "block", fontSize: "0.75rem" }}>
                      Username
                    </span>
                    <strong>{String(initial.username)}</strong>
                  </div>
                  <div>
                    <span style={{ color: "var(--muted)", display: "block", fontSize: "0.75rem" }}>
                      Password aktif saat ini
                    </span>
                    {typeof initial.current_password === "string" &&
                    initial.current_password ? (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                        <strong>
                          {showCurrentPassword
                            ? initial.current_password
                            : "••••••••"}
                        </strong>
                        <button
                          type="button"
                          aria-label={
                            showCurrentPassword
                              ? "Sembunyikan password saat ini"
                              : "Lihat password saat ini"
                          }
                          onClick={() =>
                            setShowCurrentPassword((prev) => !prev)
                          }
                          style={{
                            background: "none",
                            border: 0,
                            cursor: "pointer",
                            color: "var(--brand-link)",
                            padding: "2px",
                            display: "inline-flex",
                          }}
                        >
                          {showCurrentPassword ? (
                            <EyeOff size={15} />
                          ) : (
                            <Eye size={15} />
                          )}
                        </button>
                      </span>
                    ) : (
                      <span className="muted">
                        Belum tersinkron (isi password baru di bawah untuk menyinkronkan)
                      </span>
                    )}
                  </div>
                </div>
                <div className="form-grid">
                  <div className="field full">
                    <label htmlFor="santri-edit-new-password">
                      Ubah password (opsional)
                    </label>
                    <PasswordInput
                      id="santri-edit-new-password"
                      placeholder="Kosongkan jika tidak ingin mengubah password"
                      minLength={5}
                      maxLength={72}
                      autoComplete="new-password"
                      {...register("new_password")}
                    />
                    <div style={{ marginTop: "4px", display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setValue("new_password", generateTemporaryPassword(), {
                            shouldValidate: true,
                          })
                        }
                      >
                        Buat password acak
                      </Button>
                    </div>
                    <label className="check-field" style={{ marginTop: "8px" }}>
                      <input type="checkbox" {...register("must_change_password")} />
                      <span>Wajibkan pengguna mengganti password saat login berikutnya (opsional)</span>
                    </label>
                    <small>
                      Jika santri mengganti password lewat menu Profil, password aktif di atas otomatis ikut berubah.
                    </small>
                  </div>
                </div>
              </>
            )}
          </>
        )
      )}
      {error && (
        <p role="alert" className="form-error mt-5">
          {error}
        </p>
      )}
      <div className="form-footer">
        <Button variant="outline" type="button" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={loading || isSubmitting || (moduleKey === "jurnal" && !initial && (!sessionId || roster?.session !== String(sessionId) || Boolean(roster?.error)))}>
          {isSubmitting ? (
            <LoaderCircle size={17} className="animate-spin" />
          ) : (
            <Check size={17} />
          )}
          {createAccount ? "Daftarkan & buat akun" : `Simpan ${moduleKey === "jurnal" ? "catatan" : "data"}`}
        </Button>
      </div>
    </form>
  );
}
export function ModulePage({
  moduleKey,
  actor,
  studentId,
  openCreate = false,
  preset,
}: {
  moduleKey: string;
  actor: Actor;
  studentId?: string;
  openCreate?: boolean;
  preset?: Row;
}) {
  const meta = modules[moduleKey];
  const router = useRouter();
  const [result, setResult] = useState<{
      rows: Row[];
      total: number;
      pageSize: number;
    }>({ rows: [], total: 0, pageSize: 20 }),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [search, setSearch] = useState(""),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(1),
    [status, setStatus] = useState(""),
    [fromDate, setFromDate] = useState(""),
    [toDate, setToDate] = useState(""),
    [refresh, setRefresh] = useState(0),
    [form, setForm] = useState<{ initial: Row | null; ruleId?: string } | null>(
      openCreate && meta.write.includes(actor.role) ? { initial: null } : null,
    ),
    [detail, setDetail] = useState<Row | null>(null),
    [confirmation, setConfirmation] = useState<Confirmation | null>(null),
    [busy, setBusy] = useState(false),
    [confirmError, setConfirmError] = useState(""),
    [calendar, setCalendar] = useState(false),
    [day, setDay] = useState<Date | undefined>(),
    [importing, setImporting] = useState(false),
    [showArchived, setShowArchived] = useState(false);
  const [attendanceLesson, setAttendanceLesson] = useState<string | null>(null),
    [reminderInvoice, setReminderInvoice] = useState<string | null>(null);
  const [reportFilters, setReportFilters] = useState<Record<string, string>>(
    {},
  );
  const [filterOptions, setFilterOptions] = useState<Record<string, Row[]>>({});
  const [existingAccount, setExistingAccount] = useState(false);
  const [recentAccount, setRecentAccount] = useState<WelcomeAccountInfo | null>(null);
  const [approvedApplicant, setApprovedApplicant] = useState<{ id: string; name: string } | null>(null);
  const canWrite = meta.write.includes(actor.role);
  const combinedProfile = ["santri", "pengajar", "wali"].includes(moduleKey);
  const workflow: Record<string, { hint: string; links: [string, string][] }> = {
    pendaftar: { hint: "Menyetujui status menjadi DITERIMA belum membuat akun login. Klik tombol Buat akun santri pada baris pendaftar agar otomatis masuk ke Data santri, lalu kirim username & password lewat WhatsApp.", links: [["santri", "Lihat data santri"]] },
    santri: { hint: "Daftarkan santri, tentukan pengajar, lalu buat jadwal dan tagihan.", links: [["pengajar", "Siapkan pengajar"], ["wali", "Daftarkan wali"], ["jadwal", "Buat jadwal"]] },
    pengajar: { hint: "Buat akun dan profil sekaligus. Hubungkan santri binaan untuk memberikan akses belajar.", links: [["relasi-pengajar", "Atur santri binaan"], ["jadwal", "Atur jadwal"]] },
    wali: { hint: "Buat akun wali, lalu hubungkan anak agar wali dapat melihat perkembangannya.", links: [["relasi-wali", "Hubungkan anak"], ["santri", "Data santri"]] },
    program: { hint: "Siapkan jenis pembelajaran sebelum membuat paket dan jadwal.", links: [["paket", "Atur paket"], ["jadwal", "Buat jadwal"]] },
    paket: { hint: "Tetapkan frekuensi belajar dan biaya paket sebelum mendaftarkan santri.", links: [["program", "Program belajar"], ["santri", "Daftarkan santri"]] },
    kelas: { hint: "Buat kelas, kemudian tentukan peserta dan pengajarnya.", links: [["anggota-kelas", "Atur peserta"], ["pengajar-kelas", "Atur pengajar"], ["jadwal", "Buat jadwal"]] },
    jadwal: { hint: "Buat jadwal berulang, gabung mengaji, isi jurnal dan tandai pertemuan selesai.", links: [["jurnal", "Jurnal mengaji"], ["absensi", "Riwayat kehadiran"]] },
    absensi: { hint: "Kehadiran dicatat dari jadwal pertemuan atau sekaligus saat mengisi jurnal.", links: [["jadwal", "Buka jadwal"], ["jurnal", "Jurnal mengaji"]] },
    jurnal: { hint: "Isi kehadiran, materi dan batas bacaan dalam satu catatan. Terbitkan agar santri dan wali dapat membacanya.", links: [["jadwal", "Pilih pertemuan"], ["evaluasi", "Evaluasi belajar"]] },
    evaluasi: { hint: "Buat evaluasi berkala dari catatan belajar, lalu gunakan evaluasi terbit untuk membuat rapor.", links: [["jurnal", "Lihat jurnal"], ["rapor", "Rapor digital"]] },
    rapor: { hint: "Buat rapor dari evaluasi, periksa PDF, kemudian terbitkan untuk santri dan wali.", links: [["evaluasi", "Evaluasi belajar"]] },
    tagihan: { hint: "Buat tagihan bulanan atau individual. Konfirmasi pembayaran harus diperiksa bendahara sebelum saldo berubah.", links: [["rekening", "Rekening pembayaran"], ["pembayaran", "Periksa pembayaran"]] },
    pembayaran: { hint: "Konfirmasi pembayaran dari tagihan. Bendahara memeriksa dana sebelum verifikasi.", links: [["tagihan", "Lihat tagihan"], ["rekening", "Rekening pembayaran"]] },
  };
  const guidance = workflow[moduleKey];
  const finance = ["SUPER_ADMIN", "BENDAHARA"].includes(actor.role);
  const teaching = ["SUPER_ADMIN", "PENGAJAR"].includes(actor.role);
  const filterSources = useMemo(
    () =>
      teaching
        ? ["jadwal", "jurnal", "absensi"].includes(moduleKey)
          ? ["pengajar", "program", "kelas"]
          : ["evaluasi", "rapor", "tugas"].includes(moduleKey)
            ? ["pengajar"]
            : []
        : [],
    [teaching, moduleKey],
  );
  useEffect(() => {
    let alive = true;
    if (!filterSources.length) return;
    Promise.all(
      filterSources.map(
        async (source) =>
          [source, (await api(`/api/data/${source}?options=1`)).rows] as const,
      ),
    )
      .then((entries) => {
        if (alive) setFilterOptions(Object.fromEntries(entries));
      })
      .catch(() => {
        if (alive)
          toast.error("Pilihan filter belum dapat dimuat. Muat ulang halaman.");
      });
    return () => {
      alive = false;
    };
  }, [filterSources]);
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  const params = useMemo(() => {
    const p = new URLSearchParams({ page: String(page) });
    if (query) p.set("q", query);
    if (status) p.set("status", status);
    if (studentId) p.set("student_id", studentId);
    if (calendar) p.set("options", "1");
    for (const [key, value] of Object.entries(reportFilters))
      if (value) p.set(key, value);
    if (fromDate) p.set("from", fromDate);
    if (toDate) p.set("to", toDate);
    if (showArchived) p.set("archived", "1");
    return p.toString();
  }, [
    page,
    query,
    status,
    studentId,
    calendar,
    fromDate,
    toDate,
    reportFilters,
    showArchived,
  ]);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    api(`/api/data/${moduleKey}?${params}`)
      .then((data) => {
        if (alive) {
          setResult(data);
          setLoading(false);
          setError("");
        }
      })
      .catch((e) => {
        if (alive) {
          setResult({ rows: [], total: 0, pageSize: 20 });
          setError(e.message);
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [moduleKey, params, refresh]);
  const reload = useCallback(() => {
    setRefresh((n) => n + 1);
  }, []);
  function confirm(
    title: string,
    description: string,
    run: Confirmation["run"],
    kind?: Confirmation["kind"],
  ) {
    setConfirmError("");
    setConfirmation({ title, description, run, kind });
  }
  const rows =
    calendar && day
      ? result.rows.filter(
          (r) =>
            jakartaDate(new Date(String(r.starts_at))) === jakartaDate(day),
        )
      : result.rows;
  const hasListFilters = Boolean(query || status || fromDate || toDate || studentId || (calendar && day) || showArchived || Object.values(reportFilters).some(Boolean));
  const showGettingStarted = Boolean(guidance && !loading && !error && result.total === 0 && !hasListFilters);
  const emptyTitle = hasListFilters ? "Tidak ada hasil yang cocok" : `Belum ada ${meta.title.toLowerCase()}`;
  const emptyDescription = hasListFilters
    ? "Ubah pencarian atau hapus filter untuk melihat data lain."
    : canWrite
      ? moduleKey === "santri" ? "Daftarkan santri untuk mulai mencatat jadwal, jurnal, dan tagihan."
        : moduleKey === "pengajar" ? "Daftarkan pengajar agar kelas dan catatan belajar memiliki pendamping."
        : moduleKey === "pendaftar" ? "Pendaftaran dari halaman publik akan muncul di sini."
        : `Gunakan tombol di atas untuk menambahkan ${meta.title.toLowerCase()}.`
      : "Catatan akan tampil setelah pengelola atau pengajar menambahkannya.";
  const errorDetail = error.startsWith("Permintaan belum berhasil")
    ? "Periksa koneksi Anda. Jika masalah berlanjut, hubungi pengelola."
    : error;
  const clearListFilters = () => {
    setSearch("");
    setQuery("");
    setStatus("");
    setFromDate("");
    setToDate("");
    setDay(undefined);
    setReportFilters({});
    setShowArchived(false);
    setPage(1);
  };
  const relations = ["relasi-wali", "relasi-pengajar", "anggota-kelas", "pengajar-kelas"];
  function canEditRow(row: Row) {
    if (moduleKey === "absensi") return teaching;
    if (!canWrite) return false;
    if (moduleKey === "jadwal") return ["TERJADWAL", "BERLANGSUNG"].includes(String(row.status));
    if (moduleKey === "rapor") return row.status === "DRAFT";
    if (moduleKey === "tagihan") return Number(row.paid) === 0 && !["LUNAS", "DIBATALKAN"].includes(String(row.status));
    if (moduleKey === "pembayaran") return row.status === "PENDING" && (finance || row.created_by === actor.id);
    return Boolean(meta.editable);
  }
  function canRemoveRow(row: Row) {
    if (moduleKey === "absensi") return teaching && row.status !== "BELUM_DIABSEN";
    if (!canWrite) return false;
    if (moduleKey === "pengguna") return row.id !== actor.id && row.active === true;
    if (moduleKey === "santri") return row.status !== "NONAKTIF";
    if (moduleKey === "template") return row.enabled === true;
    if (moduleKey === "pendaftar") return row.status === "DITOLAK";
    if (archiveModules.includes(moduleKey)) return row.active === true;
    if (relations.includes(moduleKey) || moduleKey === "hari-libur") return true;
    if (moduleKey === "jadwal") return ["TERJADWAL", "BERLANGSUNG"].includes(String(row.status));
    if (moduleKey === "tagihan") return Number(row.paid) === 0 && !["LUNAS", "DIBATALKAN"].includes(String(row.status));
    if (moduleKey === "pembayaran") return finance && row.status === "PENDING";
    if (["jurnal", "evaluasi", "rapor"].includes(moduleKey)) return row.status === "DRAFT";
    return moduleKey === "tugas" && !row.completed;
  }
  function editRow(row: Row) {
    if (moduleKey === "absensi") {
      setAttendanceLesson(String(row.session_id));
      return;
    }
    if (moduleKey === "jadwal") {
      confirm(
        "Ubah waktu pertemuan",
        "Pertemuan pengganti dibuat dengan tetap menyimpan riwayat sebelumnya.",
        (f) => api("/api/actions/lesson", "POST", {
          id: row.id, action: "RESCHEDULE",
          starts_at: new Date(`${f.get("starts_at")}:00+07:00`).toISOString(),
          ends_at: new Date(`${f.get("ends_at")}:00+07:00`).toISOString(),
        }), "reschedule",
      );
      return;
    }
    setForm({ initial: row });
  }
  function removeRow(row: Row) {
    const archive = archiveModules.includes(moduleKey);
    const cancel = ["jadwal", "tagihan"].includes(moduleKey);
    const reject = moduleKey === "pembayaran";
    const title = moduleKey === "absensi" ? "Reset absensi?" : archive ? "Arsipkan data?" : cancel ? "Batalkan data?" : reject ? "Tolak konfirmasi pembayaran?" : "Hapus data?";
    const description = moduleKey === "absensi" ? "Status kembali menjadi Belum diabsen dan catatan kehadiran dikosongkan." : archive ? "Data dinonaktifkan dan riwayat tetap tersimpan. Akun terkait tidak dapat login jika dinonaktifkan."
      : cancel ? "Data dibatalkan, tetapi riwayat tetap disimpan."
      : reject ? "Konfirmasi ditolak. Saldo tagihan tidak berubah."
      : relations.includes(moduleKey) ? "Hubungan dihapus dan hak akses yang berasal dari hubungan ini dicabut."
      : "Data ini akan dihapus. Pastikan data yang dipilih sudah benar.";
    confirm(title, description, () => api(`/api/data/${moduleKey}`, "DELETE", { id: row.id }));
  }
  const columns: ColumnDef<Row>[] = [
    ...meta.columns.map((key) => ({
      accessorKey: key,
      header: labels[key] ?? key,
      cell: ({ row }: { row: { original: Row } }) =>
        key === "name" &&
        moduleKey === "santri" &&
        actor.role !== "BENDAHARA" ? (
          <Link
            className="text-cyan-700"
            href={`/dashboard/santri/${row.original.id}`}
          >
            {String(row.original[key])}
          </Link>
        ) : (
          valueCell(key, row.original[key])
        ),
    })),
    {
      id: "actions",
      header: "Tindakan",
      cell: ({ row: { original: r } }) => (
        <div className="table-actions">
          <div className="row-crud-actions" role="group" aria-label="Lihat, edit dan hapus">
            <Button size="icon" variant="ghost" title="Lihat detail" aria-label="Lihat detail" onClick={() => setDetail(r)}>
              <Eye size={16} />
              <span className="mobile-action-label">Lihat</span>
            </Button>
            <Button size="icon" variant="ghost" title={canEditRow(r) ? "Edit data" : "Data terkunci atau akses terbatas"} aria-label="Edit data" disabled={!canEditRow(r)} onClick={() => editRow(r)}>
              <Pencil size={16} />
              <span className="mobile-action-label">Edit</span>
            </Button>
            <Button size="icon" variant="ghost" className="row-delete" title={canRemoveRow(r) ? (archiveModules.includes(moduleKey) ? "Hapus / arsipkan" : "Hapus / batalkan") : "Riwayat dilindungi atau akses terbatas"} aria-label="Hapus data" disabled={!canRemoveRow(r)} onClick={() => removeRow(r)}>
              <Trash2 size={16} />
              <span className="mobile-action-label">Hapus</span>
            </Button>
          </div>
          {moduleKey === "jadwal" &&
            teaching &&
            !["DIBATALKAN", "DIJADWALKAN_ULANG"].includes(String(r.status)) && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAttendanceLesson(String(r.id))}
              >
                Absensi
              </Button>
            )}
          {moduleKey === "jadwal" && teaching &&
            !["DIBATALKAN", "DIJADWALKAN_ULANG"].includes(String(r.status)) && (
              <Button asChild size="sm" variant="outline">
                <Link href={`/dashboard/jurnal?add=1&session_id=${r.id}`}>Isi jurnal</Link>
              </Button>
            )}
          {moduleKey === "evaluasi" && teaching && r.status === "PUBLISHED" && (
            <Button asChild size="sm" variant="outline">
              <Link href={`/dashboard/rapor?add=1&evaluation_id=${r.id}`}>Buat rapor</Link>
            </Button>
          )}
          {moduleKey === "tagihan" && modules.pembayaran.write.includes(actor.role) &&
            !["LUNAS", "DIBEBASKAN", "DIBATALKAN"].includes(String(r.status)) && (
              <Button asChild size="sm" variant="outline">
                <Link href={`/dashboard/pembayaran?add=1&invoice_id=${r.id}`}>Konfirmasi bayar</Link>
              </Button>
            )}
          {moduleKey === "jadwal" && r.status === "TERJADWAL" && (
            <>
              <Button asChild size="sm" variant="outline">
                <a
                  href={String(r.meeting_url)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Gabung mengaji
                </a>
              </Button>
              {teaching && (
                <>
                  {r.rule_id && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        try {
                          const rule = await api(
                            `/api/schedule-rules/${r.rule_id}`,
                          );
                          setForm({
                            initial: { ...rule, start_date: "" },
                            ruleId: String(r.rule_id),
                          });
                        } catch (e) {
                          toast.error(
                            e instanceof Error
                              ? e.message
                              : "Gagal membuka pola jadwal",
                          );
                        }
                      }}
                    >
                      Ubah pola
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      confirm(
                        "Batalkan pertemuan?",
                        "Pertemuan tetap tersimpan dalam riwayat dan dikeluarkan dari perhitungan kehadiran.",
                        () =>
                          api("/api/actions/lesson", "POST", {
                            id: r.id,
                            action: "CANCEL",
                          }),
                      )
                    }
                  >
                    Batalkan
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      confirm(
                        "Jadwalkan ulang",
                        "Pertemuan pengganti dibuat tanpa mengubah riwayat lama.",
                        (f) =>
                          api("/api/actions/lesson", "POST", {
                            id: r.id,
                            action: "RESCHEDULE",
                            starts_at: new Date(
                              `${f.get("starts_at")}:00+07:00`,
                            ).toISOString(),
                            ends_at: new Date(
                              `${f.get("ends_at")}:00+07:00`,
                            ).toISOString(),
                          }),
                        "reschedule",
                      )
                    }
                  >
                    Ubah waktu
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      confirm(
                        "Selesaikan pertemuan?",
                        "Tandai pertemuan ini sebagai selesai setelah pembelajaran berlangsung.",
                        () =>
                          api("/api/actions/lesson", "POST", {
                            id: r.id,
                            action: "COMPLETE",
                          }),
                      )
                    }
                  >
                    Selesai
                  </Button>
                </>
              )}
            </>
          )}
          {moduleKey === "pembayaran" && r.status === "PENDING" && finance && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  confirm(
                    "Verifikasi pembayaran?",
                    "Pastikan dana benar-benar sudah diterima di rekening atau kas lembaga.",
                    () =>
                      api("/api/actions/verify-payment", "POST", {
                        id: r.id,
                        approve: true,
                      }),
                  )
                }
              >
                Verifikasi
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  confirm(
                    "Tolak konfirmasi?",
                    "Nominal tagihan tidak akan berubah.",
                    () =>
                      api("/api/actions/verify-payment", "POST", {
                        id: r.id,
                        approve: false,
                      }),
                  )
                }
              >
                Tolak
              </Button>
            </>
          )}
          {(moduleKey === "rapor" ||
            (moduleKey === "pembayaran" && r.status === "VERIFIED")) && (
            <Button asChild size="sm" variant="outline">
              <a
                href={`/api/export/${moduleKey}?id=${r.id}&format=pdf`}
                target="_blank"
                rel="noreferrer"
              >
                {moduleKey === "rapor" ? "Lihat PDF" : "Kuitansi"}
              </a>
            </Button>
          )}
          {moduleKey === "rapor" && r.status === "DRAFT" && teaching && (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                confirm(
                  "Terbitkan rapor?",
                  "Snapshot diperbarui dari evaluasi dan jurnal, lalu dikunci sebagai rapor terbit.",
                  () =>
                    api("/api/data/rapor", "POST", {
                      id: r.id,
                      evaluation_id: r.evaluation_id,
                      title: r.title,
                      publish: true,
                    }),
                )
              }
            >
              Terbitkan
            </Button>
          )}
          {moduleKey === "rapor" && r.status === "PUBLISHED" && (
            <Button asChild size="sm" variant="ghost">
              <a
                target="_blank"
                rel="noreferrer"
                href={`https://wa.me/?text=${encodeURIComponent(`*Assalamu’alaikum Warahmatullahi Wabarakatuh* ✨\n\nAlhamdulillah, Rapor Belajar *NgajiConnect* telah tersedia dan dapat diakses melalui portal:\n${typeof window !== "undefined" ? window.location.origin : ""}/dashboard/rapor\n\n_Semoga menjadi penyemangat dalam terus belajar dan mencintai Al-Qur’an._ ✨`)}`}
              >
                Bagikan
              </a>
            </Button>
          )}
          {moduleKey === "tagihan" &&
            finance &&
            !["LUNAS", "DIBEBASKAN", "DIBATALKAN"].includes(
              String(r.status),
            ) && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setReminderInvoice(String(r.id))}
                >
                  Ingatkan
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    confirm(
                      "Batalkan tagihan?",
                      "Tagihan tanpa pembayaran terverifikasi dapat dibatalkan.",
                      () =>
                        api("/api/actions/cancel-invoice", "POST", {
                          id: r.id,
                        }),
                    )
                  }
                >
                  Batalkan
                </Button>
              </>
            )}
          {moduleKey === "pendaftar" && r.status !== "DITOLAK" && (
            r.account_student_id ? (
              <Button asChild size="sm" variant="outline">
                <Link href={`/dashboard/santri/${String(r.account_student_id)}`}>
                  Lihat profil santri
                </Link>
              </Button>
            ) : (
              <Button asChild size="sm" variant={r.status === "DITERIMA" ? "default" : "outline"}>
                <Link href={`/dashboard/santri?add=1&application_id=${String(r.id)}`}>
                  {r.status === "DITERIMA" ? "Buat akun santri" : "Terima & buat akun"}
                </Link>
              </Button>
            )
          )}
          {moduleKey === "pengguna" && r.id !== actor.id && (
            <>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  confirm(
                    "Atur ulang password",
                    "Masukkan password baru (minimal 5 karakter) untuk pemilik akun ini.",
                    (f) =>
                      api("/api/actions/reset-password", "POST", {
                        id: r.id,
                        password: f.get("password"),
                        must_change_password: f.get("must_change_password") === "on",
                      }),
                    "password",
                  )
                }
              >
                Reset
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  confirm(
                    r.active ? "Nonaktifkan akun?" : "Aktifkan akun?",
                    "Perubahan berlaku segera. Sesi pengguna yang sedang aktif akan diakhiri.",
                    () =>
                      api("/api/actions/toggle-user", "POST", {
                        id: r.id,
                        active: !r.active,
                      }),
                  )
                }
              >
                {r.active ? "Nonaktifkan" : "Aktifkan"}
              </Button>
            </>
          )}

        </div>
      ),
    },
  ];
  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });
  const reportDownloads = () => ["csv", "xlsx", "pdf"].map((format) => (
    <Button key={format} asChild variant="outline" size="sm">
      <a
        href={`/api/export/${moduleKey}?${params}&format=${format}`}
        target={format === "pdf" ? "_blank" : undefined}
        rel="noreferrer"
      >
        <Download size={14} />
        {format === "xlsx" ? "Excel" : format.toUpperCase()}
      </a>
    </Button>
  ));
  const importControl = () => moduleKey === "santri" && canWrite ? (
    <Button variant="outline" size="sm" onClick={() => setImporting(true)}>
      <Upload size={14} />
      Import CSV / Excel
    </Button>
  ) : null;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{meta.title}</h1>
          <p>{meta.description}</p>
        </div>
        <div className="heading-actions">
          {moduleKey === "jadwal" && (
            <Button asChild variant="outline">
              <Link href="/dashboard/jadwal/mingguan">Mingguan</Link>
            </Button>
          )}
          {moduleKey === "jadwal" && (
            <Button variant="outline" onClick={() => setCalendar(!calendar)}>
              {calendar ? <List size={17} /> : <CalendarDays size={17} />}{" "}
              {calendar ? "Daftar" : "Kalender"}
            </Button>
          )}
          {canWrite && (
            <Button onClick={() => { setExistingAccount(false); setForm({ initial: null }); }}>
              <Plus size={17} />
              {moduleKey === "jurnal"
                ? "Isi jurnal"
                : combinedProfile ? (moduleKey === "santri" ? "Daftarkan santri" : moduleKey === "pengajar" ? "Daftarkan pengajar" : "Daftarkan wali")
                : moduleKey === "pembayaran"
                  ? "Konfirmasi pembayaran"
                  : moduleKey === "jadwal" ? "Buat jadwal" : moduleKey === "tagihan" ? "Buat tagihan" : moduleKey === "evaluasi" ? "Buat evaluasi" : moduleKey === "rapor" ? "Buat rapor" : `Tambah ${moduleKey === "relasi-wali" || moduleKey === "relasi-pengajar" ? "hubungan" : "data"}`}
            </Button>
          )}
        </div>
      </div>
      {(showGettingStarted || moduleKey === "pendaftar") && guidance && (
        <section className="workflow-guide" aria-label="Langkah penggunaan">
          <div><strong>Alur penggunaan</strong><p>{!canWrite && !teaching && moduleKey !== "tagihan" && moduleKey !== "pembayaran" ? "Lihat informasi yang tersedia dan buka menu terkait untuk mengikuti perkembangan belajar." : guidance.hint}</p></div>
          <div className="workflow-links">
            {guidance.links.filter(([key]) => modules[key]?.read.includes(actor.role)).map(([key, label]) => (
              <Link key={key} href={`/dashboard/${key}${studentId ? `?student_id=${encodeURIComponent(studentId)}` : ""}`} className="button button-outline button-sm">{label}</Link>
            ))}
          </div>
        </section>
      )}
      {moduleKey === "pendaftar" && approvedApplicant && (
        <section className="info-banner" role="status" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", borderRadius: "12px" }}>
          <div>
            <strong>Pendaftar {approvedApplicant.name} disetujui (DITERIMA).</strong>
            <p style={{ margin: "2px 0 0" }}>Klik tombol di samping untuk langsung membuat akun login dan memasukkannya ke Data santri.</p>
          </div>
          <Button asChild size="sm">
            <Link href={`/dashboard/santri?add=1&application_id=${approvedApplicant.id}`}>
              Buat akun santri sekarang
            </Link>
          </Button>
        </section>
      )}
      {recentAccount && (
        <AccountShareBanner
          id={recentAccount.id}
          roleLabel={recentAccount.roleLabel}
          name={recentAccount.name}
          username={recentAccount.username}
          whatsapp={recentAccount.whatsapp}
          onClose={() => setRecentAccount(null)}
        />
      )}
      {moduleKey === "notifikasi" && (
        <div className="info-banner">
          <Info size={20} />
          <span>
            Membuka WhatsApp manual tidak menandai pesan terkirim. Status
            UNKNOWN memerlukan pemeriksaan provider sebelum mencoba kembali.
          </span>
        </div>
      )}
      <div className="export-row">
        <span className="export-label export-desktop">Unduh laporan</span>
        <div className="export-desktop export-controls">{reportDownloads()}{importControl()}</div>
        <details className="mobile-export">
          <summary><Download size={16} /> Laporan &amp; impor <ChevronRight size={16} className="mobile-export-chevron" /></summary>
          <div className="export-controls">{reportDownloads()}{importControl()}</div>
        </details>
        {moduleKey === "tagihan" && finance && (
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              confirm(
                "Buat tagihan bulanan",
                "Tagihan mengikuti SPP santri aktif. Periode yang sudah ada tidak akan digandakan.",
                (f) =>
                  api("/api/actions/generate-invoices", "POST", {
                    period: f.get("period"),
                  }),
                "period",
              )
            }
          >
            Generate bulanan
          </Button>
        )}
      </div>
      <div className={calendar ? "calendar-layout" : ""}>
        {calendar && (
          <div className="card calendar-panel">
            <DayPicker
              mode="single"
              selected={day}
              onSelect={setDay}
              locale={idLocale}
              timeZone="Asia/Jakarta"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => setDay(undefined)}
            >
              Semua tanggal
            </Button>
            <p className="text-sm mt-3 text-slate-600">
              Kalender memfilter pertemuan pada tanggal terpilih.
            </p>
          </div>
        )}
        <section className="card data-section">
          <div className="toolbar">
            <div className="search-box">
              <Search size={16} />
              <input
                aria-label="Cari data"
                placeholder={`Cari ${meta.title.toLowerCase()}…`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {[
              "santri",
              "jadwal",
              "evaluasi",
              "rapor",
              "tagihan",
              "pembayaran",
            ].includes(moduleKey) && (
              <select
                aria-label="Filter status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua status</option>
                {(moduleKey === "santri"
                  ? ["AKTIF", "NONAKTIF", "LULUS"]
                  : moduleKey === "jadwal"
                    ? [
                        "TERJADWAL",
                        "BERLANGSUNG",
                        "SELESAI",
                        "DIBATALKAN",
                        "DIJADWALKAN_ULANG",
                      ]
                    : moduleKey === "tagihan"
                      ? [
                          "BELUM_BAYAR",
                          "SEBAGIAN",
                          "LUNAS",
                          "JATUH_TEMPO",
                          "DIBEBASKAN",
                          "DIBATALKAN",
                        ]
                      : moduleKey === "pembayaran"
                        ? ["PENDING", "VERIFIED", "REJECTED"]
                        : ["DRAFT", "PUBLISHED"]
                ).map((s) => (
                  <option key={s} value={s}>
                    {toLabel(s)}
                  </option>
                ))}
              </select>
            )}
            {canWrite && archiveModules.includes(moduleKey) && (
              <Button
                size="sm"
                variant="outline"
                aria-pressed={showArchived}
                onClick={() => {
                  setShowArchived((visible) => !visible);
                  setPage(1);
                }}
              >
                {showArchived ? "Sembunyikan arsip" : "Tampilkan arsip"}
              </Button>
            )}
          </div>
          <div className="report-date-filters">
            {filterSources.map((source) => {
              const key =
                source === "pengajar"
                  ? "teacher_id"
                  : source === "program"
                    ? "program_id"
                    : "class_id";
              return (
                <label className="field" key={source}>
                  <span>Filter {source}</span>
                  <select
                    value={reportFilters[key] ?? ""}
                    onChange={(e) => {
                      setReportFilters({
                        ...reportFilters,
                        [key]: e.target.value,
                      });
                      setPage(1);
                    }}
                  >
                    <option value="">Semua {source}</option>
                    {filterOptions[source]?.map((row) => (
                      <option key={String(row.id)} value={String(row.id)}>
                        {String(row.name)}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
            <label className="field">
              <span>Dari tanggal</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="field">
              <span>Sampai tanggal</span>
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            {(fromDate || toDate) && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setFromDate("");
                  setToDate("");
                  setPage(1);
                }}
              >
                Hapus rentang
              </Button>
            )}
            <small className="muted">
              {moduleKey === "tagihan"
                ? "Berdasarkan jatuh tempo"
                : moduleKey === "evaluasi"
                  ? "Berdasarkan awal periode"
                  : moduleKey === "santri"
                    ? "Berdasarkan mulai program"
                    : moduleKey === "pembayaran"
                      ? "Berdasarkan tanggal pembayaran"
                      : ["jadwal", "jurnal", "absensi"].includes(moduleKey)
                        ? "Berdasarkan tanggal pertemuan"
                        : "Berdasarkan tanggal pencatatan"}
            </small>
          </div>
          {error ? (
            <div className="module-state module-state-error" role="alert">
              <div>
                <h3>{meta.title} belum dapat dimuat</h3>
                <p>{errorDetail}</p>
              </div>
              <Button onClick={reload} variant="outline">
                Coba lagi
              </Button>
            </div>
          ) : loading ? (
            <div className="skeleton large m-5" />
          ) : !rows.length ? (
            <div className="module-state module-state-empty">
              <div>
                <h3>{emptyTitle}</h3>
                <p>{emptyDescription}</p>
              </div>
              {hasListFilters ? (
                <Button variant="outline" onClick={clearListFilters}>Hapus filter</Button>
              ) : null}
            </div>
          ) : (
            <>
              <div
                role="region"
                aria-label={`Tabel ${meta.title}`}
                tabIndex={0}
                className={
                  moduleKey === "jadwal"
                    ? "table-wrap desktop-records schedule-table"
                    : "table-wrap desktop-records"
                }
              >
                <table>
                  <thead>
                    {table.getHeaderGroups().map((group) => (
                      <tr key={group.id}>
                        {group.headers.map((header) => (
                          <th key={header.id} className={monetaryColumns.has(header.column.id) ? "numeric-cell" : undefined}>
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                          </th>
                        ))}
                      </tr>
                    ))}
                  </thead>
                  <tbody>
                    {table.getRowModel().rows.map((row) => (
                      <tr key={row.id}>
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id} className={monetaryColumns.has(cell.column.id) ? "numeric-cell" : undefined}>
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mobile-records" aria-label={`Daftar ${meta.title}`}>
                {table.getRowModel().rows.map((row) => {
                  const cells = row.getVisibleCells();
                  const identity = ["name", "student_name", "program_name", "title", "number", "parent_name", "teacher_name", "class_name"].find((key) => meta.columns.includes(key) && row.original[key] != null) ?? meta.columns[0];
                  const titleCell = cells.find((cell) => cell.column.id === identity);
                  return (
                    <article key={row.id} className="mobile-record">
                      <header className="mobile-record-heading">
                        <h3>{titleCell ? flexRender(titleCell.column.columnDef.cell, titleCell.getContext()) : "Data"}</h3>
                        {meta.columns.includes("status") && <Status value={row.original.status} />}
                      </header>
                      <dl className="mobile-record-fields">
                        {cells.filter((cell) => !["actions", identity, "status"].includes(cell.column.id)).map((cell) => (
                          <div key={cell.id} className={monetaryColumns.has(cell.column.id) ? "numeric-cell" : undefined}>
                            <dt>{labels[cell.column.id] ?? cell.column.id}</dt>
                            <dd>{flexRender(cell.column.columnDef.cell, cell.getContext())}</dd>
                          </div>
                        ))}
                      </dl>
                      <div className="mobile-record-actions">
                        {cells.filter((cell) => cell.column.id === "actions").map((cell) => (
                          <div key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</div>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
          <footer className="pagination">
            <span>
              {result.total} data{day ? ` · ${dateLabel(day)}` : ""}
            </span>
            {!calendar && (
              <div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page === 1}
                  onClick={() => setPage((n) => n - 1)}
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft size={15} />
                </Button>
                <span className="px-2 py-1">
                  {page} /{" "}
                  {Math.max(1, Math.ceil(result.total / result.pageSize))}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page * result.pageSize >= result.total}
                  onClick={() => setPage((n) => n + 1)}
                  aria-label="Halaman berikutnya"
                >
                  <ChevronRight size={15} />
                </Button>
              </div>
            )}
          </footer>
        </section>
      </div>
      <Dialog
        open={Boolean(reminderInvoice)}
        onOpenChange={(open) => {
          if (!open) setReminderInvoice(null);
        }}
        title="Preview pengingat SPP"
        description="Periksa rincian tagihan sebelum menghubungi penerima."
      >
        {reminderInvoice && (
          <ReminderPreview
            invoiceId={reminderInvoice}
            onQueued={() => {
              setReminderInvoice(null);
              reload();
            }}
          />
        )}
      </Dialog>
      <Dialog
        open={Boolean(attendanceLesson)}
        onOpenChange={(open) => {
          if (!open) setAttendanceLesson(null);
        }}
        title="Absensi pertemuan"
        description="Isi kehadiran seluruh peserta dalam satu formulir."
      >
        {attendanceLesson && (
          <AttendanceForm
            sessionId={attendanceLesson}
            onSaved={() => {
              setAttendanceLesson(null);
              toast.success("Absensi berhasil disimpan");
              reload();
            }}
          />
        )}
      </Dialog>
      <Dialog
        open={Boolean(form)}
        onOpenChange={(open) => {
          if (!open) setForm(null);
        }}
        title={
          form?.ruleId
            ? "Ubah pola jadwal mendatang"
            : `${form?.initial ? "Edit" : "Tambah"} ${meta.title.toLowerCase()}`
        }
        description={
          form?.ruleId
            ? "Tanggal mulai adalah tanggal efektif perubahan, paling cepat besok. Pertemuan terjadwal sejak tanggal tersebut diganti. Riwayat sebelumnya tetap tersimpan."
            : meta.description
        }
      >
        {form && combinedProfile && !form.initial && (
          <div className="info-banner mt-4">
            <span>{existingAccount ? "Gunakan akun yang sudah dibuat sebelumnya." : "Isi data sekali saja. Akun login dan profil dibuat bersamaan."}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => setExistingAccount(!existingAccount)}>{existingAccount ? "Buat akun baru" : "Gunakan akun lama"}</Button>
          </div>
        )}
        {form && (
          <FormEditor
            key={`${String(form.initial?.id ?? "new")}-${existingAccount}`}
            moduleKey={moduleKey}
            initial={form.initial}
            ruleId={form.ruleId}
            defaults={form.initial ? undefined : preset}
            createAccount={combinedProfile && !form.initial && !existingAccount}
            onCancel={() => setForm(null)}
            onSaved={(id, extra) => {
              const isNew = !form?.initial;
              setForm(null);
              reload();
              if (extra?.approvedApplicant) setApprovedApplicant(extra.approvedApplicant);
              if (extra?.account && (moduleKey !== "santri" || !isNew)) setRecentAccount(extra.account);
              if (isNew && id && moduleKey === "santri") router.push(`/dashboard/santri/${id}`);
            }}
          />
        )}
      </Dialog>
      <Dialog
        open={Boolean(detail)}
        onOpenChange={(open) => {
          if (!open) setDetail(null);
        }}
        title={`Detail ${meta.title.toLowerCase()}`}
      >
        <dl className="detail-grid">
          {detail &&
            Object.entries(detail)
              .filter(
                ([key, v]) =>
                  !key.endsWith("_id") &&
                  key !== "id" &&
                  key !== "current_password" &&
                  key !== "maps_url" &&
                  v !== null &&
                  typeof v !== "object",
              )
              .map(([key, v]) => (
                <div key={key}>
                  <dt>
                    {labels[key] ??
                      meta.fields.find((f) => f.key === key)?.label ??
                      toLabel(key)}
                  </dt>
                  <dd>{valueCell(key, v)}</dd>
                </div>
              ))}
        </dl>
        {detail && moduleKey === "santri" && String(detail.learning_mode ?? "") === "Offline" && Boolean(detail.home_address || detail.domicile) && (
          <a href={studentMapsHref(String(detail.maps_url ?? ""), String(detail.home_address || detail.domicile))} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center text-blue-700 underline mt-3">Buka alamat di Google Maps</a>
        )}
        {detail &&
          typeof detail.scores === "object" &&
          detail.scores !== null && (
            <div className="scores-grid">
              {Object.entries(detail.scores as Row).map(([key, value]) => (
                <div key={key}>
                  <b className="text-sm">{toLabel(key)}</b>
                  <p className="text-sm">
                    {value === null ? "Tidak dinilai" : `${value} / 5`}
                  </p>
                </div>
              ))}
            </div>
          )}
        {detail && moduleKey === "template" && (
          <div className="info-banner">
            Preview template: {String(detail.body)}
          </div>
        )}
        {detail &&
          ["santri", "pengajar", "wali", "pengguna"].includes(moduleKey) &&
          actor.role === "SUPER_ADMIN" && (
            <div className="mt-5">
              <AccountShareBanner
                id={String(detail.id)}
                userId={String(
                  moduleKey === "pengguna" ? detail.id : detail.user_id,
                )}
                currentPassword={
                  detail.current_password
                    ? String(detail.current_password)
                    : null
                }
                mustChangePassword={Boolean(detail.must_change_password)}
                roleLabel={
                  moduleKey === "santri"
                    ? "Santri"
                    : moduleKey === "pengajar"
                      ? "Pengajar"
                      : moduleKey === "wali"
                        ? "Orang tua & wali"
                        : String(detail.role ?? "Pengguna")
                }
                name={String(detail.name ?? "")}
                username={String(detail.username ?? "")}
                whatsapp={detail.whatsapp ? String(detail.whatsapp) : null}
                onPasswordChanged={reload}
              />
            </div>
          )}
      </Dialog>
      <Dialog
        open={Boolean(confirmation)}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmation(null);
        }}
        title={confirmation?.title ?? "Konfirmasi"}
        description={confirmation?.description}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setConfirmError("");
            try {
              await confirmation?.run(new FormData(e.currentTarget));
              toast.success("Perubahan berhasil diproses");
              setConfirmation(null);
              reload();
            } catch (err) {
              setConfirmError(
                err instanceof Error ? err.message : "Gagal memproses",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          {confirmation?.kind === "password" && (
            <div className="mt-5" style={{ display: "grid", gap: "10px" }}>
              <div className="field">
                <label htmlFor="confirm-reset-password">Password baru (minimal 5 karakter)</label>
                <PasswordInput
                  id="confirm-reset-password"
                  name="password"
                  minLength={5}
                  maxLength={72}
                  required
                  autoComplete="new-password"
                />
              </div>
              <label className="check-field">
                <input type="checkbox" name="must_change_password" />
                <span>Wajibkan ganti password saat masuk berikutnya (opsional)</span>
              </label>
            </div>
          )}
          {confirmation?.kind === "period" && (
            <label className="field mt-5">
              <span>Periode</span>
              <input
                name="period"
                type="month"
                defaultValue={jakartaDate().slice(0, 7)}
                required
              />
            </label>
          )}
          {confirmation?.kind === "reschedule" && (
            <div className="form-grid">
              <label className="field">
                <span>Mulai (WIB)</span>
                <input type="datetime-local" name="starts_at" required />
              </label>
              <label className="field">
                <span>Selesai (WIB)</span>
                <input type="datetime-local" name="ends_at" required />
              </label>
            </div>
          )}
          {confirmError && (
            <p className="form-error mt-5" role="alert">
              {confirmError}
            </p>
          )}
          <div className="form-footer">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmation(null)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Memproses…" : "Konfirmasi"}
            </Button>
          </div>
        </form>
      </Dialog>
      <Dialog
        open={importing}
        onOpenChange={setImporting}
        title="Import santri dari CSV atau Excel"
        description="Maksimal 100 santri per import. CSV maksimal 512 KB; Excel .xlsx maksimal 2 MB, satu worksheet tanpa formula atau macro. Semua baris disimpan dalam satu transaksi."
      >
        <p className="text-sm text-slate-500 mt-5">
          Kolom: name, username, email, temporary_password, gender,
          guardian_name, whatsapp, start_date, end_date, level, monthly_fee.
          Gender: LAKI_LAKI / PEREMPUAN. Tanggal: YYYY-MM-DD.
        </p>
        <form
          className="mt-5"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const file = new FormData(e.currentTarget).get("file") as File;
            try {
              const r = await fetch("/api/import/santri", {
                method: "POST",
                headers: {
                  "Content-Type": file.name.toLowerCase().endsWith(".xlsx")
                    ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    : "text/csv",
                },
                body: file,
              });
              const j = await r.json();
              if (!r.ok) throw new Error(j.error);
              toast.success(`${j.count} santri berhasil diimpor`);
              setImporting(false);
              reload();
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Import gagal");
            } finally {
              setBusy(false);
            }
          }}
        >
          <input
            aria-label="Berkas CSV atau Excel"
            name="file"
            type="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            required
          />
          <div className="form-footer">
            <Button disabled={busy} type="submit">
              {busy ? "Mengimpor…" : "Import santri"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
