import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActor } from "@/lib/auth";
import { dateLabel, money, timeLabel } from "@/lib/domain";
import { listModule } from "@/services/catalog";
import { labels, modules } from "@/lib/modules";
import { ModuleShell } from "@/components/module-shell";
import { AccountShareBanner } from "@/components/account-share-banner";

function formatDetailValue(key: string, value: unknown) {
  if (key === "monthly_fee") return money(Number(value));
  if (key === "gender") {
    if (value === "LAKI_LAKI") return "Laki-laki";
    if (value === "PEREMPUAN") return "Perempuan";
  }
  if (["start_date", "end_date", "birth_date"].includes(key)) {
    return dateLabel(String(value));
  }
  if (key === "created_at") {
    return `${dateLabel(String(value))} · ${timeLabel(String(value))} WIB`;
  }
  if (key === "must_change_password") {
    return value ? "Wajib ganti password saat masuk" : "Langsung masuk dashboard (aktif)";
  }
  if (key === "status") return String(value).replaceAll("_", " ");
  return String(value);
}

export default async function StudentDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requireActor();
  if (actor.role === "BENDAHARA") notFound();
  const { id } = await params;
  const row = (await listModule(actor, "santri", new URLSearchParams({ id })))
    .rows[0];
  if (!row) notFound();
  return (
    <ModuleShell>
      <div className="page-heading">
        <div>
          <h1>{String(row.name)}</h1>
          <p>
            {String(row.student_code)} · {String(row.level)}
          </p>
        </div>
        <Link className="button button-outline" href="/dashboard/santri">
          Data santri
        </Link>
      </div>
      {actor.role === "SUPER_ADMIN" && (
        <>
          <AccountShareBanner
            id={id}
            userId={String(row.user_id)}
            currentPassword={row.current_password ? String(row.current_password) : null}
            mustChangePassword={Boolean(row.must_change_password)}
            roleLabel="Santri"
            name={String(row.name)}
            username={String(row.username)}
            whatsapp={row.whatsapp ? String(row.whatsapp) : null}
          />
          <section className="workflow-guide">
            <div><strong>Langkah berikutnya</strong><p>Hubungkan wali dan pengajar bila belum ada, buat jadwal, lalu siapkan SPP. Anda dapat kembali ke profil ini kapan saja.</p></div>
            <div className="workflow-links">
              <Link className="button button-outline" href={`/dashboard/wali?add=1&student_id=${id}`}>Daftarkan wali baru</Link>
              <Link className="button button-outline" href={`/dashboard/relasi-wali?add=1&student_id=${id}`}>Hubungkan wali lama</Link>
              <Link className="button button-outline" href={`/dashboard/relasi-pengajar?add=1&student_id=${id}`}>Tentukan pengajar</Link>
              <Link className="button button-primary" href={`/dashboard/jadwal?add=1&student_id=${id}`}>Buat jadwal</Link>
              <Link className="button button-outline" href={`/dashboard/tagihan?add=1&student_id=${id}`}>Buat tagihan SPP</Link>
            </div>
          </section>
        </>
      )}
      <nav className="detail-tabs" aria-label="Riwayat santri">
        {[
          "jadwal",
          "absensi",
          "jurnal",
          "tugas",
          "evaluasi",
          "rapor",
          "tagihan",
          "pembayaran",
        ]
          .filter((k) => modules[k].read.includes(actor.role))
          .map((k) => (
            <Link key={k} href={`/dashboard/${k}?student_id=${id}`}>
              {modules[k].title}
            </Link>
          ))}
      </nav>
      <section className="card">
        <div className="card-header">
          <h2>Profil santri</h2>
        </div>
        <dl className="detail-grid">
          {Object.entries(row)
            .filter(
              ([k, v]) =>
                !k.endsWith("_id") &&
                k !== "id" &&
                k !== "updated_at" &&
                k !== "current_password" &&
                v !== null &&
                v !== "" &&
                typeof v !== "object",
            )
            .map(([k, v]) => (
              <div key={k}>
                <dt>
                  {labels[k] ??
                    modules.santri.fields.find((f) => f.key === k)?.label ??
                    k}
                </dt>
                <dd>{formatDetailValue(k, v)}</dd>
              </div>
            ))}
        </dl>
      </section>
    </ModuleShell>
  );
}
