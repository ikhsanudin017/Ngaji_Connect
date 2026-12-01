"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/client";
import { Button } from "./ui/button";
export function SettingsForm() {
  const [settings, setSettings] = useState<Record<string, unknown> | null>(
      null,
    ),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    api("/api/settings")
      .then(setSettings)
      .catch((e) => setError(e.message));
  }, []);
  const fields = [
    ["name", "Nama lembaga", "text"],
    ["tagline", "Tagline", "text"],
    ["logo_url", "URL logo HTTPS (opsional)", "url"],
    ["address", "Alamat", "text"],
    ["whatsapp", "WhatsApp lembaga", "tel"],
    ["email", "Email lembaga", "email"],
    ["principal", "Penanggung jawab", "text"],
    ["city", "Kota penerbitan rapor", "text"],
    ["due_day", "Tanggal jatuh tempo bulanan (1–28)", "number"],
    ["reminder_days", "Hari pengingat relatif jatuh tempo", "text"],
    ["retention_days", "Retensi log (hari)", "number"],
  ];
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Pengaturan lembaga</h1>
          <p>Identitas, administrasi, dan kebijakan notifikasi.</p>
        </div>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {settings ? (
        <div className="settings-form">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              const f = new FormData(e.currentTarget);
              const data = Object.fromEntries(
                fields.map(([k]) => [k, String(f.get(k) ?? "").trim() || null]),
              );
              try {
                await api("/api/settings", "PATCH", {
                  ...data,
                  due_day: Number(data.due_day),
                  retention_days: Number(data.retention_days),
                  reminder_days: String(data.reminder_days)
                    .split(",")
                    .map((x) => Number(x.trim())),
                  reminders_enabled: f.get("reminders_enabled") === "on",
                });
                toast.success("Pengaturan berhasil disimpan");
                window.location.reload();
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : "Gagal menyimpan",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            {[
              {
                title: "Identitas lembaga",
                description:
                  "Nama dan identitas yang ditampilkan pada aplikasi dan dokumen.",
                keys: [
                  "name",
                  "tagline",
                  "logo_url",
                  "address",
                  "principal",
                  "city",
                ],
              },
              {
                title: "Kontak",
                description:
                  "Kontak resmi untuk pertanyaan santri dan orang tua.",
                keys: ["whatsapp", "email"],
              },
              {
                title: "Tagihan & pengingat",
                description:
                  "Jadwal administrasi bulanan dan kebijakan penyimpanan log.",
                keys: ["due_day", "reminder_days", "retention_days"],
              },
            ].map((group) => (
              <section className="settings-section" key={group.title}>
                <header>
                  <h2>{group.title}</h2>
                  <p>{group.description}</p>
                </header>
                <div className="form-grid mt-0">
                  {fields
                    .filter(([key]) => group.keys.includes(key))
                    .map(([key, label, type]) => (
                      <label key={key} className="field">
                        <span>{label}</span>
                        <input
                          name={key}
                          type={type}
                          defaultValue={
                            Array.isArray(settings[key])
                              ? (settings[key] as unknown[]).join(",")
                              : String(
                                  settings[key] ??
                                    (key === "name"
                                      ? "NgajiConnect"
                                      : key === "tagline"
                                        ? "Bersama menumbuhkan generasi Qurani"
                                        : key === "city"
                                          ? "Jakarta"
                                          : key === "due_day"
                                            ? 10
                                            : key === "reminder_days"
                                              ? "-7,-3,0,3"
                                              : key === "retention_days"
                                                ? 365
                                                : ""),
                                )
                          }
                          required={[
                            "name",
                            "tagline",
                            "city",
                            "due_day",
                            "reminder_days",
                            "retention_days",
                          ].includes(key)}
                        />
                        {key === "reminder_days" && (
                          <small>
                            Contoh -7,-3,0,3 berarti H-7, H-3, hari jatuh tempo,
                            dan H+3.
                          </small>
                        )}
                      </label>
                    ))}
                </div>
              </section>
            ))}
            <section className="settings-section">
              <header>
                <h2>Pengiriman notifikasi</h2>
                <p>Atur penggunaan pengingat otomatis untuk lembaga.</p>
              </header>
              <div className="settings-section-body">
                <label className="check-field">
                  <input
                    type="checkbox"
                    name="reminders_enabled"
                    defaultChecked={settings.reminders_enabled !== false}
                  />
                  Aktifkan pengingat otomatis
                </label>
                <p className="text-sm text-slate-500">
                  Token WhatsApp dikelola melalui environment server. Pengaturan
                  retensi menjadi acuan kebijakan operasional; penghapusan data
                  akademik tidak berjalan otomatis.
                </p>
                <Button type="submit" disabled={busy}>
                  {busy ? "Menyimpan…" : "Simpan pengaturan"}
                </Button>
              </div>
            </section>
          </form>
        </div>
      ) : (
        !error && <div className="skeleton large" />
      )}
    </>
  );
}
