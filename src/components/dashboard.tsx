"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  BookOpen,
  Users,
  CalendarDays,
  ClipboardCheck,
  Wallet,
  Plus,
  NotebookPen,
  FileCheck2,
  Heart,
} from "lucide-react";
import {
  type Actor,
  jakartaDate,
  money,
  dateLabel,
  timeLabel,
} from "@/lib/domain";
import { Button } from "./ui/button";
type Row = Record<string, unknown>;
export function Empty({
  title = "Belum ada data",
  description = "Data akan muncul setelah aktivitas tercatat.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <BookOpen size={25} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}
function Chart({
  rows,
  currency = false,
  progress = false,
}: {
  rows: Row[];
  currency?: boolean;
  progress?: boolean;
}) {
  return rows.length ? (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={rows.map((r) => ({ ...r, value: Number(r.value) }))}
          margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient
              id={currency ? "fill-money" : "fill-attendance"}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor="#04DAFF" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#04DAFF" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#eaf1f5" vertical={false} />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#8ba1af", fontSize: 11 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={50}
            tick={{ fill: "#8ba1af", fontSize: 11 }}
            tickFormatter={(v) =>
              currency ? `${Number(v) / 1000}rb` : String(v)
            }
            allowDecimals={false}
          />
          <Tooltip
            formatter={(value) =>
              currency ? money(Number(value)) : String(value)
            }
            labelStyle={{ color: "#123c51" }}
            contentStyle={{
              borderRadius: 10,
              border: "1px solid #dfedf2",
              fontSize: 12,
            }}
          />
          <Area
            type="monotone"
            dataKey="value"
            name={
              currency
                ? "Penerimaan"
                : progress
                  ? "Rata-rata nilai"
                  : "Kehadiran"
            }
            stroke="#08b5d6"
            strokeWidth={2.5}
            fill={`url(#${currency ? "fill-money" : "fill-attendance"})`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  ) : (
    <Empty
      title="Grafik menunggu aktivitas"
      description="Grafik mengikuti data yang tercatat pada periode terpilih."
    />
  );
}
export function Dashboard({ actor }: { actor: Actor }) {
  const [period, setPeriod] = useState(jakartaDate().slice(0, 7)),
    [child, setChild] = useState(""),
    [data, setData] = useState<Row | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch(
      `/api/dashboard?period=${period}${child ? `&student_id=${child}` : ""}`,
      { signal: controller.signal },
    )
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        setData(j);
        setError("");
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      });
    return () => controller.abort();
  }, [period, child]);
  const student = data?.students as Row | undefined,
    attendance = data?.attendance as Row | undefined,
    finance = data?.finance as Row | undefined;
  const learning = actor.role !== "BENDAHARA",
    managing = ["SUPER_ADMIN", "PENGAJAR"].includes(actor.role),
    parents = actor.role === "ORANG_TUA";
  const stats = learning
    ? [
        {
          label: managing ? "Santri aktif" : "Santri terhubung",
          value: Number(student?.active ?? 0),
          hint: managing
            ? `${student?.total ?? 0} santri terdaftar`
            : "Dalam akun Anda",
          icon: Users,
        },
        {
          label: "Pertemuan hari ini",
          value: Number(data?.todayCount ?? 0),
          hint: "Jadwal aktif hari ini",
          icon: CalendarDays,
        },
        {
          label: "Tingkat kehadiran",
          value:
            attendance && Number(attendance.total) > 0
              ? `${Math.round((Number(attendance.present) / Number(attendance.total)) * 100)}%`
              : "—",
          hint: `${attendance?.present ?? 0} dari ${attendance?.total ?? 0} absensi`,
          icon: ClipboardCheck,
        },
        {
          label:
            actor.role === "PENGAJAR" ? "Jurnal terbaru" : "SPP terverifikasi",
          value:
            actor.role === "PENGAJAR"
              ? ((data?.journals as Row[])?.length ?? 0)
              : money(Number(finance?.paid ?? 0)),
          hint:
            actor.role === "PENGAJAR"
              ? "Catatan terpublikasi"
              : "Pada periode terpilih",
          icon: actor.role === "PENGAJAR" ? NotebookPen : Wallet,
        },
      ]
    : [
        {
          label: "Total tagihan",
          value: money(Number(finance?.billed ?? 0)),
          hint: "Pada periode terpilih",
          icon: Wallet,
        },
        {
          label: "Pembayaran terverifikasi",
          value: money(Number(finance?.paid ?? 0)),
          hint: "Pembayaran untuk tagihan periode",
          icon: ClipboardCheck,
        },
        {
          label: "Sisa tagihan",
          value: money(Number(finance?.outstanding ?? 0)),
          hint: "Termasuk pembayaran sebagian",
          icon: Wallet,
        },
        {
          label: "Santri lunas",
          value: Number(finance?.settled ?? 0),
          hint: `${finance?.unpaid ?? 0} tagihan belum lunas`,
          icon: Users,
        },
      ];
  const progressView = ["SANTRI", "ORANG_TUA"].includes(actor.role);
  const journals = (data?.journals ?? []) as Row[],
    lessons = (data?.upcoming ?? []) as Row[];
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>
            Assalamu’alaikum, {actor.name.split(" ")[0]}{" "}
            <span className="text-cyan-600">✦</span>
          </h1>
          <p>
            {parents
              ? "Temani dan rayakan setiap langkah belajar ananda."
              : "Semoga hari ini dipenuhi ilmu dan keberkahan."}
          </p>
        </div>
        <div className="heading-actions">
          {parents && (
            <select
              aria-label="Pilih anak"
              value={child}
              onChange={(e) => setChild(e.target.value)}
            >
              <option value="">Semua anak</option>
              {((data?.children ?? []) as Row[]).map((c) => (
                <option key={String(c.id)} value={String(c.id)}>
                  {String(c.name)}
                </option>
              ))}
            </select>
          )}
          <input
            type="month"
            aria-label="Periode dashboard"
            value={period}
            onChange={(e) => {
              if (e.target.value) setPeriod(e.target.value);
            }}
          />
        </div>
      </div>
      {error ? (
        <div className="status-error" role="alert">
          <h2>Data belum dapat ditampilkan</h2>
          <p>{error}</p>
          <Button variant="outline" onClick={() => window.location.reload()}>
            Muat ulang
          </Button>
        </div>
      ) : !data ? (
        <>
          <div className="stats-grid">
            {[1, 2, 3, 4].map((n) => (
              <div className="skeleton" key={n} />
            ))}
          </div>
          <div className="skeleton large" />
        </>
      ) : (
        <>
          <section className="welcome-card">
            <div>
              <h2>
                {learning
                  ? "Setiap ayat, satu langkah kebaikan."
                  : "Administrasi tertib, belajar lebih tenang."}
              </h2>
              <p>
                {learning
                  ? "Mari dampingi perjalanan belajar dengan perhatian. Lihat jadwal dan catat perkembangan hari ini."
                  : "Pantau tagihan dan verifikasi pembayaran untuk mendukung kelancaran pembelajaran."}
              </p>
              <Button asChild size="sm">
                <Link
                  href={
                    learning ? "/dashboard/jadwal" : "/dashboard/pembayaran"
                  }
                >
                  {learning ? <CalendarDays size={16} /> : <Wallet size={16} />}{" "}
                  {learning ? "Lihat jadwal mengaji" : "Periksa pembayaran"}
                </Link>
              </Button>
            </div>
            <span className="welcome-book">
              <BookOpen size={47} strokeWidth={1.4} />
            </span>
          </section>
          <div className="stats-grid">
            {stats.map((stat) => (
              <section className="stat-card" key={stat.label}>
                <div className="stat-card-top">
                  <span>{stat.label}</span>
                  <span className="icon-tile">
                    <stat.icon size={19} />
                  </span>
                </div>
                <strong>{stat.value}</strong>
                <small>{stat.hint}</small>
              </section>
            ))}
          </div>
          {actor.role === "SUPER_ADMIN" && (
            <div className="stats-grid">
              {[
                { label: "Pengajar aktif", value: data.teachers },
                { label: "Kelas aktif", value: data.classes },
                { label: "Pertemuan minggu ini", value: data.weekCount },
                { label: "Santri nonaktif", value: student?.inactive },
              ].map((s) => (
                <section className="stat-card" key={s.label}>
                  <div className="stat-card-top">{s.label}</div>
                  <strong>{Number(s.value ?? 0)}</strong>
                </section>
              ))}
            </div>
          )}
          {actor.role === "PENGAJAR" && (
            <div className="info-banner">
              Perlu dilengkapi: {Number((data.pending as Row)?.attendance ?? 0)}{" "}
              absensi dan {Number((data.pending as Row)?.journals ?? 0)} jurnal
              pertemuan yang telah dimulai.
            </div>
          )}
          <div className="dashboard-grid">
            <section className="card">
              <header className="card-header">
                <div>
                  <h2>
                    {learning
                      ? progressView
                        ? "Perkembangan belajar"
                        : "Konsistensi kehadiran"
                      : "Penerimaan SPP"}
                  </h2>
                  <p>
                    {learning
                      ? progressView
                        ? "Rata-rata indikator dinilai, skala 1?5"
                        : "Kehadiran tercatat sepanjang periode"
                      : "Pembayaran terverifikasi menurut tanggal bayar"}
                  </p>
                </div>
                <span className="tag">{period}</span>
              </header>
              <Chart
                rows={
                  ((learning
                    ? progressView
                      ? data.progressChart
                      : data.attendanceChart
                    : data.financeChart) ?? []) as Row[]
                }
                currency={!learning}
                progress={progressView}
              />
            </section>
            <section className="card">
              <header className="card-header">
                <div>
                  <h2>{learning ? "Jadwal terdekat" : "Ringkasan tagihan"}</h2>
                  <p>
                    {learning
                      ? "Siapkan waktu untuk belajar bersama"
                      : "Informasi administrasi periode terpilih"}
                  </p>
                </div>
                <Link
                  href={learning ? "/dashboard/jadwal" : "/dashboard/tagihan"}
                >
                  Lihat semua
                </Link>
              </header>
              {learning ? (
                lessons.length ? (
                  <div className="card-body">
                    {lessons.map((l) => (
                      <div className="lesson-item" key={String(l.id)}>
                        <span className="date-tile">
                          <b>
                            {new Intl.DateTimeFormat("id-ID", {
                              day: "2-digit",
                              timeZone: "Asia/Jakarta",
                            }).format(new Date(String(l.starts_at)))}
                          </b>
                          <small>
                            {new Intl.DateTimeFormat("id-ID", {
                              month: "short",
                              timeZone: "Asia/Jakarta",
                            }).format(new Date(String(l.starts_at)))}
                          </small>
                        </span>
                        <div className="lesson-info">
                          <h3>{String(l.program_name)}</h3>
                          <p>
                            {timeLabel(String(l.starts_at))}–
                            {timeLabel(String(l.ends_at))} WIB ·{" "}
                            {String(l.teacher_name)}
                          </p>
                          <Button asChild size="sm" variant="outline">
                            <a
                              href={String(l.meeting_url)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Gabung mengaji
                            </a>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty
                    title="Belum ada jadwal mendatang"
                    description="Jadwal yang dibuat pengajar akan tampil di sini."
                  />
                )
              ) : (
                <div className="card-body">
                  <div className="journal-snippet">
                    <h3>Tagihan belum lunas</h3>
                    <p>
                      {Number(finance?.unpaid ?? 0)} tagihan perlu
                      ditindaklanjuti
                    </p>
                  </div>
                  <div className="journal-snippet">
                    <h3>Sisa pembayaran</h3>
                    <p>{money(Number(finance?.outstanding ?? 0))}</p>
                  </div>
                  <Button asChild variant="outline" className="mt-5">
                    <Link href="/dashboard/tagihan">Kelola tagihan</Link>
                  </Button>
                </div>
              )}
            </section>
          </div>
          <div className="lower-grid">
            <section className="card">
              <header className="card-header">
                <div>
                  <h2>
                    {learning ? "Catatan belajar terbaru" : "Kelola keuangan"}
                  </h2>
                  <p>
                    {learning
                      ? "Kemajuan yang tercatat oleh pengajar"
                      : "Akses cepat administrasi"}
                  </p>
                </div>
                <Heart size={18} className="text-cyan-600" />
              </header>
              {learning ? (
                journals.length ? (
                  <div className="card-body">
                    {journals.map((j) => (
                      <div className="journal-snippet" key={String(j.id)}>
                        <h3>
                          {String(j.student_name)}{" "}
                          <span className="tag success">
                            {String(j.category)}
                          </span>
                        </h3>
                        <p>
                          <b>Batas bacaan:</b> {String(j.last_reading)}
                        </p>
                        {Boolean(j.memorization) && (
                          <p>Hafalan: {String(j.memorization)}</p>
                        )}
                        {Boolean(j.homework) && (
                          <p>Latihan: {String(j.homework)}</p>
                        )}
                        {Boolean(j.improvement) && (
                          <p>Catatan: {String(j.improvement)}</p>
                        )}
                        {Boolean(j.next_target) && (
                          <p>Target: {String(j.next_target)}</p>
                        )}
                        <small>{dateLabel(String(j.starts_at))}</small>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty
                    title="Perjalanan baru akan dimulai"
                    description="Jurnal yang dipublikasikan pengajar muncul di sini."
                  />
                )
              ) : (
                <div className="card-body quick-actions">
                  <Link href="/dashboard/tagihan">
                    <Wallet size={18} />
                    Tagihan
                  </Link>
                  <Link href="/dashboard/rekening">
                    <Wallet size={18} />
                    Rekening
                  </Link>
                </div>
              )}
            </section>
            <section className="card">
              <header className="card-header">
                <div>
                  <h2>Akses cepat</h2>
                  <p>Selesaikan aktivitas Anda dengan mudah</p>
                </div>
              </header>
              <div className="card-body quick-actions">
                {actor.role === "SUPER_ADMIN" && (
                  <Link href="/dashboard/santri">
                    <Plus size={18} />
                    Tambah santri
                  </Link>
                )}
                {managing && (
                  <Link href="/dashboard/jurnal">
                    <NotebookPen size={18} />
                    Isi jurnal
                  </Link>
                )}
                {learning && (
                  <Link href="/dashboard/rapor">
                    <FileCheck2 size={18} />
                    Rapor digital
                  </Link>
                )}
                {actor.role !== "PENGAJAR" && (
                  <Link href="/dashboard/tagihan">
                    <Wallet size={18} />
                    Tagihan SPP
                  </Link>
                )}
                <Link href="/dashboard/profil">
                  <Heart size={18} />
                  Profil & notifikasi
                </Link>
              </div>
            </section>
          </div>
        </>
      )}
    </>
  );
}
