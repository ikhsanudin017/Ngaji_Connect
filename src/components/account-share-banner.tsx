"use client";

import { useState, useSyncExternalStore } from "react";
import { Copy, Eye, EyeOff, MessageCircle, Check } from "lucide-react";
import { toast } from "sonner";
import {
  buildAccountShareMessage,
  clearWelcomeDraft,
  getWelcomeDraft,
  subscribeWelcomeDraft,
  whatsappShareUrl,
} from "@/lib/welcome-draft";
import { Button } from "./ui/button";

const subscribeWindow = () => () => {};

export function AccountShareBanner({
  id,
  roleLabel,
  name,
  username,
  whatsapp,
  onClose,
}: {
  id: string;
  roleLabel: string;
  name: string;
  username: string;
  whatsapp?: string | null;
  onClose?: () => void;
}) {
  const draft = useSyncExternalStore(
    subscribeWelcomeDraft,
    () => getWelcomeDraft(id),
    () => null,
  );
  const origin = useSyncExternalStore(
    subscribeWindow,
    () => (typeof window !== "undefined" ? window.location.origin : ""),
    () => "",
  );
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);

  const effectiveWhatsapp = draft?.whatsapp ?? whatsapp ?? null;
  const loginUrl = `${origin}/login`;
  const message = buildAccountShareMessage({
    name: draft?.name ?? name,
    roleLabel: draft?.roleLabel ?? roleLabel,
    username: draft?.username ?? username,
    password: draft?.password,
    loginUrl,
  });
  const waHref = whatsappShareUrl(effectiveWhatsapp, message);

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      toast.success("Informasi login berhasil disalin");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Salin manual teks di atas jika browser memblokir clipboard.");
    }
  }

  return (
    <section
      className="info-banner"
      aria-label="Informasi pengiriman akun"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        borderRadius: "12px",
      }}
    >
      <div>
        <strong style={{ display: "block", marginBottom: "4px" }}>
          {draft
            ? `Akun ${draft.roleLabel.toLowerCase()} berhasil dibuat — siap dikirim ke WhatsApp`
            : `Informasi akun login (${username})`}
        </strong>
        <p style={{ margin: 0 }}>
          {draft
            ? "Kirimkan link masuk, username, dan password sementara ini ke pemilik akun. Password sementara hanya ditampilkan sementara di halaman ini."
            : "Kirim ulang link masuk dan username ke santri/wali lewat WhatsApp bila dibutuhkan."}
        </p>
      </div>

      {draft && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px 24px",
            padding: "10px 14px",
            background: "#FFFFFF",
            border: "1px solid var(--line)",
            borderRadius: "8px",
            fontSize: "0.875rem",
          }}
        >
          <div>
            <span style={{ color: "var(--muted)", display: "block", fontSize: "0.75rem" }}>
              Username
            </span>
            <strong>{draft.username}</strong>
          </div>
          <div>
            <span style={{ color: "var(--muted)", display: "block", fontSize: "0.75rem" }}>
              Password sementara
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <strong>{showPassword ? draft.password : "••••••••••••"}</strong>
              <button
                type="button"
                aria-label={showPassword ? "Sembunyikan password sementara" : "Tampilkan password sementara"}
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  background: "none",
                  border: 0,
                  cursor: "pointer",
                  color: "var(--brand-link)",
                  padding: "2px",
                  display: "inline-flex",
                }}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </span>
          </div>
          <div>
            <span style={{ color: "var(--muted)", display: "block", fontSize: "0.75rem" }}>
              Link masuk
            </span>
            <strong>{loginUrl || "/login"}</strong>
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
        <Button asChild size="sm">
          <a href={waHref} target="_blank" rel="noreferrer">
            <MessageCircle size={15} />
            {draft ? "Kirim akun ke WhatsApp" : "Kirim info login ke WhatsApp"}
          </a>
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={copyMessage}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? "Tersalin" : "Salin pesan login"}
        </Button>
        {(draft || onClose) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              clearWelcomeDraft(id);
              onClose?.();
            }}
          >
            Sembunyikan
          </Button>
        )}
      </div>
    </section>
  );
}
