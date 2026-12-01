import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActor } from "@/lib/auth";
import { listModule } from "@/services/catalog";
import { labels, modules } from "@/lib/modules";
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
    <>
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
      <nav className="detail-tabs">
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
                v !== null &&
                typeof v !== "object",
            )
            .map(([k, v]) => (
              <div key={k}>
                <dt>
                  {labels[k] ??
                    modules.santri.fields.find((f) => f.key === k)?.label ??
                    k}
                </dt>
                <dd>{String(v)}</dd>
              </div>
            ))}
        </dl>
      </section>
    </>
  );
}
