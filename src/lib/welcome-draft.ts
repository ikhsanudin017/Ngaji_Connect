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
  mustChangePassword,
}: {
  name: string;
  roleLabel: string;
  username: string;
  password?: string;
  loginUrl: string;
  mustChangePassword?: boolean;
}) {
  const lines = [
    "*Assalamu’alaikum Warahmatullahi Wabarakatuh* ✨",
    "",
    `Ahlan wa sahlan, *${name}*.`,
    `Alhamdulillah, akun *${roleLabel} NgajiConnect* Anda telah aktif dan siap digunakan untuk mengakses jadwal mengaji, catatan perkembangan, dan layanan lembaga.`,
    "",
    "✨ *Detail Akses Masuk Portal*",
    `• Link Masuk : ${loginUrl}`,
    `• Username   : *${username}*`,
  ];
  if (password) {
    lines.push(`• Password   : *${password}*`);
    lines.push("");
    if (mustChangePassword) {
      lines.push(
        "❖ *Catatan:* Demi keamanan, Anda akan diminta mengganti password saat pertama kali masuk.",
      );
    } else {
      lines.push(
        "❖ *Catatan:* Anda dapat langsung masuk ke dashboard menggunakan username dan password di atas. Jika ingin mengganti password kapan saja, silakan buka menu *Profil Saya*.",
      );
    }
  } else {
    lines.push("");
    lines.push(
      "❖ *Catatan:* Silakan masuk menggunakan password Anda yang aktif. Jika lupa password, silakan hubungi pengelola lembaga untuk bantuan pengaturan ulang.",
    );
  }
  lines.push("");
  lines.push(
    "_Semoga Allah Subhanahu wa Ta’ala senantiasa memudahkan langkah kita dalam mempelajari dan mencintai Al-Qur’an._ ✨",
  );
  lines.push("");
  lines.push("*Wassalamu’alaikum Warahmatullahi Wabarakatuh*");
  lines.push("_Pengelola NgajiConnect_");
  return lines.join("\n");
}

export function whatsappShareUrl(whatsapp: string | null | undefined, message: string) {
  const digits = String(whatsapp ?? "").replace(/\D/g, "");
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  const encoded = encodeURIComponent(message);
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
