"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { Copy, Eye, EyeOff, KeyRound, MessageCircle, Check } from "lucide-react";
import { toast } from "sonner";
import {
  buildAccountShareMessage,
  clearWelcomeDraft,
  generateTemporaryPassword,
  getWelcomeDraft,
  saveWelcomeDraft,
  subscribeWelcomeDraft,
  whatsappShareUrl,
} from "@/lib/welcome-draft";
import { api } from "@/lib/client";
import { Button } from "./ui/button";
import { PasswordInput } from "./ui/password-input";

const subscribeWindow = () => () => {};

export function AccountShareBanner({
  id,
  userId,
  currentPassword,
  mustChangePassword,
  roleLabel,
  name,
  username,
  whatsapp,
  onPasswordChanged,
  onClose,
}: {
  id: string;
  userId?: string;
  currentPassword?: string | null;
  mustChangePassword?: boolean;
  roleLabel: string;
  name: string;
  username: string;
  whatsapp?: string | null;
  onPasswordChanged?: () => void;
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
  const [resetOpen, setResetOpen] = useState(false);
  const [nextPassword, setNextPassword] = useState("");
  const [forceChange, setForceChange] = useState(false);
  const [savedPassword, setSavedPassword] = useState<string | null>(null);
  const [savingReset, setSavingReset] = useState(false);
  const [resetError, setResetError] = useState("");
  const resetInputId = useId();

  const effectiveWhatsapp = draft?.whatsapp ?? whatsapp ?? null;
  const effectivePassword = savedPassword || currentPassword || draft?.password || undefined;
  const loginUrl = `${origin}/login`;
  const message = buildAccountShareMessage({
    name: draft?.name ?? name,
    roleLabel: draft?.roleLabel ?? roleLabel,
    username: draft?.username ?? username,
    password: effectivePassword,
    loginUrl,
    mustChangePassword: draft ? false : mustChangePassword,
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

  async function handleInlineReset(event: React.FormEvent) {
    event.preventDefault();
    if (!userId) return;
    setSavingReset(true);
    setResetError("");
    try {
      await api("/api/actions/reset-password", "POST", {
        id: userId,
        password: nextPassword,
        must_change_password: forceChange,
      });
      saveWelcomeDraft({
        id,
        roleLabel,
        name,
        username,
        password: nextPassword,
        whatsapp: effectiveWhatsapp,
      });
      setSavedPassword(nextPassword);
      setShowPassword(true);
      setResetOpen(false);
      setNextPassword("");
      setForceChange(false);
      onPasswordChanged?.();
      toast.success("Password baru berhasil disimpan & disinkronkan");
    } catch (err) {
      setResetError(err instanceof Error ? err.message : "Gagal menyimpan password baru");
    } finally {
      setSavingReset(false);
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
            ? `Akun ${draft.roleLabel.toLowerCase()} siap digunakan — dapat dilihat & dikirim ke WhatsApp`
            : `Informasi akun login (${username})`}
        </strong>
        <p style={{ margin: 0 }}>
          {draft
            ? "Kirimkan link masuk, username, dan password di bawah ke pemilik akun. Pengguna dapat langsung masuk ke dashboard tanpa dipaksa ganti password."
            : effectivePassword
              ? "Password aktif tersimpan terenkripsi dan otomatis tersinkronisasi jika pemilik akun mengubahnya. Klik ikon mata untuk melihat atau kirim lewat WhatsApp."
              : "Akun ini belum memiliki salinan password tersinkron. Tetapkan password baru di bawah agar dapat dilihat dan dikirim ulang via WhatsApp."}
        </p>
      </div>

      {effectivePassword && (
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
            <strong>{draft?.username ?? username}</strong>
          </div>
          <div>
            <span style={{ color: "var(--muted)", display: "block", fontSize: "0.75rem" }}>
              Password aktif
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <strong>{showPassword ? effectivePassword : "••••••••"}</strong>
              <button
                type="button"
                aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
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

      {resetOpen && userId && (
        <form
          onSubmit={handleInlineReset}
          style={{
            display: "grid",
            gap: "10px",
            padding: "12px 14px",
            background: "#FFFFFF",
            border: "1px solid var(--line)",
            borderRadius: "8px",
          }}
        >
          <div className="field">
            <label htmlFor={resetInputId}>Password baru (minimal 5 karakter)</label>
            <PasswordInput
              id={resetInputId}
              value={nextPassword}
              onChange={(e) => setNextPassword(e.target.value)}
              placeholder="Ketik password baru, mis. 12345"
              minLength={5}
              maxLength={72}
              autoComplete="new-password"
              required
            />
          </div>
          <label className="check-field" style={{ fontSize: "0.85rem" }}>
            <input
              type="checkbox"
              checked={forceChange}
              onChange={(e) => setForceChange(e.target.checked)}
            />
            <span>Wajibkan ganti password saat masuk berikutnya (opsional)</span>
          </label>
          {resetError && <p role="alert" className="form-error">{resetError}</p>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setNextPassword(generateTemporaryPassword())}
            >
              Buat password acak
            </Button>
            <Button type="submit" size="sm" disabled={savingReset}>
              {savingReset ? "Menyimpan…" : "Simpan & tampilkan password"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setResetOpen(false);
                setResetError("");
              }}
            >
              Batal
            </Button>
          </div>
        </form>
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
        {userId && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setResetError("");
              setResetOpen((prev) => !prev);
            }}
          >
            <KeyRound size={15} />
            {effectivePassword ? "Ubah password" : "Atur password baru"}
          </Button>
        )}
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
