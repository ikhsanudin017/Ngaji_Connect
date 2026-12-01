"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Button } from "./ui/button";
import { toast } from "sonner";
export function ReminderPreview({
  invoiceId,
  onQueued,
}: {
  invoiceId: string;
  onQueued: () => void;
}) {
  const [data, setData] = useState<{
      message: string;
      configured: boolean;
      recipients: { name: string; url: string }[];
    } | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    api(`/api/reminders/${invoiceId}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [invoiceId]);
  return (
    <>
      {error && <p className="form-error mt-5">{error}</p>}
      {data ? (
        <>
          <pre className="mt-5 whitespace-pre-wrap rounded-xl bg-slate-50 p-5 font-sans text-sm leading-relaxed">
            {data.message}
          </pre>
          <div className="info-banner mt-5">
            {data.configured
              ? "Pengiriman otomatis memakai template resmi Meta. Pesan di atas adalah preview untuk pengiriman manual."
              : "Integrasi WhatsApp belum aktif. Gunakan tautan manual penerima yang telah memberikan persetujuan."}
          </div>
          <div className="flex gap-3 flex-wrap">
            {data.recipients.map((r) => (
              <Button asChild variant="outline" key={r.url}>
                <a href={r.url} target="_blank" rel="noreferrer">
                  WhatsApp {r.name}
                </a>
              </Button>
            ))}
          </div>
          {!data.recipients.length && (
            <p className="text-sm text-slate-500">
              Belum ada nomor penerima dengan persetujuan WhatsApp. Minta santri
              atau wali mengisi preferensi di Profil saya.
            </p>
          )}
          <p className="text-xs text-slate-500 mt-4">
            Membuka WhatsApp manual tidak mengubah status log menjadi terkirim.
          </p>
          {data.configured && (
            <div className="form-footer">
              <Button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await api("/api/actions/reminder", "POST", {
                      id: invoiceId,
                    });
                    toast.success(
                      "Pengingat masuk antrean; menunggu proses pengiriman",
                    );
                    onQueued();
                  } catch (e) {
                    setError(
                      e instanceof Error ? e.message : "Gagal mengantrekan",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Antrekan pengiriman otomatis
              </Button>
            </div>
          )}
        </>
      ) : (
        !error && <div className="skeleton mt-5" />
      )}
    </>
  );
}
