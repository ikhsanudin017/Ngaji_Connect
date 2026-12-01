import Link from "next/link";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { publicOrganization } from "@/services/settings";
export const dynamic = "force-dynamic";
export default async function Forgot() {
  const org = await publicOrganization();
  return (
    <main className="setup-page">
      <Brand />
      <h1>Pulihkan akses akun</h1>
      <p>
        Hubungi administrator lembaga untuk verifikasi identitas dan reset
        password. Setelah menerima password sementara, Anda wajib menggantinya
        saat masuk.
      </p>
      <p>
        Jangan bagikan password melalui formulir umum atau kepada orang lain.
      </p>
      <div className="flex gap-3 flex-wrap">
        {Boolean(org.whatsapp) && (
          <Button asChild>
            <a
              href={`https://wa.me/${String(org.whatsapp).replace(/\D/g, "")}`}
              target="_blank"
              rel="noreferrer"
            >
              Hubungi admin
            </a>
          </Button>
        )}
        <Button asChild variant="outline">
          <Link href="/login">Kembali ke login</Link>
        </Button>
      </div>
    </main>
  );
}
