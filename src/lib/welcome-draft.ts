export type WelcomeAccountInfo = {
  id: string;
  roleLabel: string;
  name: string;
  username: string;
  password: string;
  whatsapp?: string | null;
};

// Keep temporary credentials strictly in memory for the current tab session only.
const drafts = new Map<string, WelcomeAccountInfo>();
const listeners = new Set<() => void>();

export function subscribeWelcomeDraft(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function saveWelcomeDraft(info: WelcomeAccountInfo) {
  drafts.set(info.id, info);
  listeners.forEach((fn) => fn());
}

export function getWelcomeDraft(id: string) {
  return drafts.get(id) ?? null;
}

export function clearWelcomeDraft(id: string) {
  drafts.delete(id);
  listeners.forEach((fn) => fn());
}

export function generateTemporaryPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  const code = Array.from(bytes, (b) => chars[b % chars.length]).join("");
  return `Ngaji-${code}`;
}

export function buildAccountShareMessage({
  name,
  roleLabel,
  username,
  password,
  loginUrl,
}: {
  name: string;
  roleLabel: string;
  username: string;
  password?: string;
  loginUrl: string;
}) {
  const lines = [
    `Assalamu'alaikum ${name},`,
    "",
    `Akun ${roleLabel} NgajiConnect Anda sudah aktif. Silakan masuk melalui:`,
    `Link masuk: ${loginUrl}`,
    `Username: ${username}`,
  ];
  if (password) {
    lines.push(`Password sementara: ${password}`);
    lines.push("");
    lines.push("Demi keamanan, Anda akan diminta mengganti password saat pertama kali masuk.");
  } else {
    lines.push("");
    lines.push("Gunakan password yang sebelumnya dikirimkan pengelola. Jika lupa, hubungi admin untuk reset password.");
  }
  return lines.join("\n");
}

export function whatsappShareUrl(whatsapp: string | null | undefined, message: string) {
  const digits = String(whatsapp ?? "").replace(/\D/g, "");
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  const encoded = encodeURIComponent(message);
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
