import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { money } from "@/lib/domain";
const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingHorizontal: 36,
    paddingBottom: 58,
    lineHeight: 1.45,
    fontSize: 10,
    color: "#102A43",
    fontFamily: "Helvetica",
  },
  brand: { fontSize: 22, fontWeight: "bold", marginBottom: 5 },
  subtitle: { color: "#475569", marginBottom: 22 },
  title: { fontSize: 17, marginBottom: 15 },
  section: { marginTop: 16, marginBottom: 6, fontSize: 12, fontWeight: "bold" },
  row: {
    flexDirection: "row",
    borderBottom: "1px solid #E2E8F0",
    paddingVertical: 7,
  },
  cell: { flex: 1, paddingRight: 8 },
  muted: { color: "#475569" },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 36,
    right: 36,
    paddingTop: 8,
    borderTop: "1px solid #CBD5E1",
    fontSize: 8,
    color: "#475569",
  },
});
type Row = Record<string, unknown>;
const val = (value: unknown) => String(value ?? "—");
export function ReportPdf({
  snapshot,
  title,
}: {
  snapshot: Row;
  title: string;
}) {
  const student = snapshot.student as Row,
    teacher = snapshot.teacher as Row,
    org = snapshot.organization as Row,
    e = snapshot.evaluation as Row,
    journal = snapshot.journal as Row;
  const attendance = snapshot.attendance as Row[];
  return (
    <Document title={title}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.brand}>{val(org.name)}</Text>
        <Text style={styles.subtitle}>{val(org.address)}</Text>
        <Text style={styles.title}>{title}</Text>
        {[
          ["Nama santri", student.name],
          ["Nomor santri", student.student_code],
          ["Level", student.level],
          ["Pengajar", teacher.name],
          ["Periode", `${e.period_start} — ${e.period_end}`],
        ].map(([k, v]) => (
          <View style={styles.row} key={val(k)}>
            <Text style={styles.cell}>{val(k)}</Text>
            <Text style={styles.cell}>{val(v)}</Text>
          </View>
        ))}
        <Text style={styles.section}>Kehadiran</Text>
        {snapshot.session_count !== undefined && (
          <Text>Jumlah pertemuan: {String(snapshot.session_count)}</Text>
        )}
        <Text>
          {attendance.map((a) => `${a.status}: ${a.count}`).join("  |  ") ||
            "Belum ada absensi pada periode ini."}
        </Text>
        <Text style={styles.section}>Penilaian pembelajaran</Text>
        {Object.entries((e.scores ?? {}) as Row).map(([k, v]) => (
          <View key={k} style={styles.row}>
            <Text style={styles.cell}>{k.replaceAll("_", " ")}</Text>
            <Text style={styles.cell}>
              {v === null ? "Tidak dinilai" : `${v} / 5`}
            </Text>
            {v !== null && (
              <View
                style={{
                  width: 120,
                  height: 8,
                  backgroundColor: "#E2E8F0",
                  marginTop: 3,
                }}
              >
                <View
                  style={{
                    width: `${Number(v) * 20}%`,
                    height: 8,
                    backgroundColor: "#0E63C4",
                  }}
                />
              </View>
            )}
          </View>
        ))}
        {[
          ["Batas terakhir bacaan", journal.last_reading],
          ["Capaian hafalan", journal.memorization],
          ["Materi", e.material],
          ["Capaian", e.achievements],
          ["Kelebihan", e.strengths],
          ["Perlu ditingkatkan", e.improvements],
          ["Perbandingan periode", e.comparison],
          ["Target selanjutnya", e.next_target],
          ["Latihan di rumah", e.home_practice],
          ["Catatan untuk orang tua", e.parent_notes],
        ].map(([k, v]) => (
          <View key={val(k)} wrap={false}>
            <Text style={styles.section}>{val(k)}</Text>
            <Text>{val(v)}</Text>
          </View>
        ))}
        <View style={{ marginTop: 30 }} wrap={false}>
          <Text>
            {val(org.city)}, {String(snapshot.issued_at).slice(0, 10)}
          </Text>
          <Text style={{ marginTop: 30 }}>
            {val(org.principal ?? teacher.name)}
          </Text>
          <Text style={styles.muted}>Penanggung jawab</Text>
        </View>
        <Text style={styles.footer} fixed>
          Dokumen pribadi • Diunduh melalui portal Ngaji Connect
        </Text>
      </Page>
    </Document>
  );
}
export function ReceiptPdf({
  payment,
  organization,
}: {
  payment: Row;
  organization: Row;
}) {
  return (
    <Document title="Kuitansi pembayaran">
      <Page size="A4" style={styles.page}>
        <Text style={styles.brand}>{val(organization.name)}</Text>
        <Text style={styles.subtitle}>{val(organization.address)}</Text>
        <Text style={styles.title}>Kuitansi Pembayaran SPP</Text>
        {[
          ["Nomor kuitansi", payment.number],
          ["Santri", payment.student_name],
          ["Tagihan", payment.invoice_number],
          ["Nominal", money(Number(payment.amount))],
          [
            "Tanggal",
            new Date(String(payment.paid_at)).toLocaleDateString("id-ID", {
              timeZone: "Asia/Jakarta",
            }),
          ],
          ["Metode", payment.method],
          ["Referensi", payment.reference],
        ].map(([k, v]) => (
          <View style={styles.row} key={val(k)}>
            <Text style={styles.cell}>{val(k)}</Text>
            <Text style={styles.cell}>{val(v)}</Text>
          </View>
        ))}
        <Text style={styles.section}>Pembayaran telah diverifikasi.</Text>
        <Text>Terima kasih atas kepercayaan dan dukungan Bapak/Ibu.</Text>
        <Text style={styles.footer}>
          Dokumen pribadi • Simpan sebagai bukti pembayaran
        </Text>
      </Page>
    </Document>
  );
}
export function TablePdf({
  title,
  headers,
  rows,
}: {
  title: string;
  headers: string[];
  rows: string[][];
}) {
  return (
    <Document title={title}>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.row}>
          {headers.map((h, i) => (
            <Text style={styles.cell} key={i}>
              {h}
            </Text>
          ))}
        </View>
        {rows.map((r, i) => (
          <View style={styles.row} key={i} wrap={false}>
            {r.map((c, j) => (
              <Text style={styles.cell} key={j}>
                {c}
              </Text>
            ))}
          </View>
        ))}
        <Text style={styles.footer} fixed>
          Ngaji Connect • Laporan pribadi
        </Text>
      </Page>
    </Document>
  );
}

export type PortalRaporPdfStudent = {
  studentCode: string;
  name: string;
  gender: string;
  programName: string;
  teacherName: string;
  learningMode: string;
  meetingsPerWeek: number;
  schedulePreference: string;
  totalSesi: number;
  totalHadir: number;
  skorAkhir: number;
  predikatLabel: string;
  indikatorLabels: string[];
  rataIndikator: number[];
  pemetaanAwal: { capaianAwal: string; skorAwal: number } | null;
  materiTerakhir: string;
  catatanTerakhir: string;
  sessions: {
    sessionDate: string;
    material: string;
    attendance: string;
    averageScore: number;
    notes: string;
  }[];
};

export function PortalStudentRaporPdf({
  orgName,
  orgTagline,
  orgWa,
  student,
}: {
  orgName: string;
  orgTagline: string;
  orgWa: string;
  student: PortalRaporPdfStudent;
}) {
  const brand = orgName || "Ngaji Connect";
  const printDate = new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
  const hasSessions = student.totalSesi > 0;
  const attendancePct = hasSessions
    ? Math.round((student.totalHadir / student.totalSesi) * 100)
    : 0;

  return (
    <Document title={`Rapor ${student.name} — ${brand}`}>
      <Page size="A4" style={styles.page}>
        {/* Kop Surat Resmi Lembaga */}
        <View
          style={{
            backgroundColor: "#064E3B",
            borderRadius: 6,
            paddingTop: 14,
            paddingBottom: 14,
            paddingHorizontal: 18,
            borderBottom: "3px solid #D4AF70",
            marginBottom: 12,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <View style={{ width: "60%" }}>
            <Text
              style={{
                fontSize: 7.5,
                fontWeight: "bold",
                color: "#FDE68A",
                letterSpacing: 1.1,
                marginBottom: 3,
              }}
            >
              DOKUMEN EVALUASI AKADEMIK RESMI
            </Text>
            <Text
              style={{
                fontSize: 16,
                fontWeight: "bold",
                color: "#FFFFFF",
                marginBottom: 3,
              }}
            >
              {brand}
            </Text>
            <Text style={{ fontSize: 8.5, color: "#D1FAE5" }}>
              {orgTagline} • WhatsApp: {orgWa}
            </Text>
          </View>

          <View style={{ width: "38%", alignItems: "flex-end" }}>
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: "bold",
                color: "#FFFFFF",
                marginBottom: 5,
              }}
            >
              RAPOR PERKEMBANGAN SANTRI
            </Text>
            <View
              style={{
                backgroundColor: "#043927",
                border: "1px solid #D4AF70",
                borderRadius: 4,
                paddingVertical: 3,
                paddingHorizontal: 8,
                marginBottom: 4,
              }}
            >
              <Text
                style={{
                  fontFamily: "Courier-Bold",
                  fontSize: 9,
                  color: "#FDE68A",
                }}
              >
                {student.studentCode}
              </Text>
            </View>
            <Text style={{ fontSize: 8, color: "#A7F3D0" }}>
              Dicetak: {printDate}
            </Text>
          </View>
        </View>

        {/* 3 Kartu Ringkasan Capaian (KPI Strip) */}
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }} wrap={false}>
          <View
            style={{
              width: "33.33%",
              backgroundColor: "#FAF8F5",
              border: "1px solid #CBD5E1",
              borderRadius: 5,
              padding: 9,
            }}
          >
            <Text
              style={{
                fontSize: 7.5,
                fontWeight: "bold",
                color: "#64748B",
                marginBottom: 3,
              }}
            >
              KEHADIRAN PERTEMUAN
            </Text>
            <Text style={{ fontSize: 12, fontWeight: "bold", color: "#0F172A" }}>
              {student.totalHadir} / {student.totalSesi} Sesi
            </Text>
            <Text style={{ fontSize: 7.5, color: "#64748B", marginTop: 2 }}>
              {hasSessions
                ? `Tingkat kehadiran ${attendancePct}%`
                : "Menunggu sesi pertama"}
            </Text>
          </View>

          <View
            style={{
              width: "33.33%",
              backgroundColor: "#ECFDF5",
              border: "1px solid #A7F3D0",
              borderRadius: 5,
              padding: 9,
            }}
          >
            <Text
              style={{
                fontSize: 7.5,
                fontWeight: "bold",
                color: "#065F46",
                marginBottom: 3,
              }}
            >
              NILAI AKHIR OTOMATIS
            </Text>
            <Text
              style={{
                fontFamily: "Courier-Bold",
                fontSize: 13,
                color: "#064E3B",
              }}
            >
              {student.skorAkhir} / 100
            </Text>
            <Text style={{ fontSize: 7.5, color: "#047857", marginTop: 2 }}>
              Akumulasi rubrik pengajar
            </Text>
          </View>

          <View
            style={{
              width: "33.33%",
              backgroundColor: "#FFFBEB",
              border: "1px solid #FDE68A",
              borderRadius: 5,
              padding: 9,
            }}
          >
            <Text
              style={{
                fontSize: 7.5,
                fontWeight: "bold",
                color: "#92400E",
                marginBottom: 3,
              }}
            >
              PREDIKAT CAPAIAN
            </Text>
            <Text style={{ fontSize: 10.5, fontWeight: "bold", color: "#78350F" }}>
              {hasSessions ? student.predikatLabel : "Belum Dinilai"}
            </Text>
            <Text style={{ fontSize: 7.5, color: "#B45309", marginTop: 2 }}>
              Standar evaluasi lembaga
            </Text>
          </View>
        </View>

        {/* Tabel Biodata Santri 2 Kolom */}
        <View
          style={{
            border: "1px solid #CBD5E1",
            borderRadius: 5,
            marginBottom: 12,
            flexDirection: "row",
            overflow: "hidden",
          }}
          wrap={false}
        >
          <View style={{ width: "50%", borderRight: "1px solid #CBD5E1" }}>
            {[
              ["Nama Santri", `${student.name} (${student.gender})`],
              ["Kode Santri", student.studentCode],
              ["Program", `${student.programName} (${student.learningMode})`],
            ].map(([k, v], i) => (
              <View
                key={k}
                style={{
                  flexDirection: "row",
                  paddingVertical: 6,
                  paddingHorizontal: 9,
                  backgroundColor: i % 2 === 0 ? "#FAF8F5" : "#FFFFFF",
                  borderBottom: i < 2 ? "1px solid #E2E8F0" : "none",
                }}
              >
                <Text style={{ width: "38%", fontSize: 8.5, fontWeight: "bold", color: "#475569" }}>
                  {k}
                </Text>
                <Text style={{ width: "62%", fontSize: 8.5, color: "#0F172A" }}>
                  {val(v)}
                </Text>
              </View>
            ))}
          </View>

          <View style={{ width: "50%" }}>
            {[
              ["Pembimbing", student.teacherName],
              ["Frekuensi & Jadwal", `${student.meetingsPerWeek}x / minggu • ${student.schedulePreference || "-"}`],
              ["Status Akademik", hasSessions ? "Aktif & Terverifikasi" : "Terdaftar Aktif"],
            ].map(([k, v], i) => (
              <View
                key={k}
                style={{
                  flexDirection: "row",
                  paddingVertical: 6,
                  paddingHorizontal: 9,
                  backgroundColor: i % 2 === 0 ? "#FAF8F5" : "#FFFFFF",
                  borderBottom: i < 2 ? "1px solid #E2E8F0" : "none",
                }}
              >
                <Text style={{ width: "42%", fontSize: 8.5, fontWeight: "bold", color: "#475569" }}>
                  {k}
                </Text>
                <Text style={{ width: "58%", fontSize: 8.5, color: "#0F172A" }}>
                  {val(v)}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {student.pemetaanAwal && (
          <View style={{ marginTop: 12, padding: 8, backgroundColor: "#FFFBEB", borderLeft: "3px solid #D4AF70", border: "1px solid #FDE68A", borderRadius: 4 }}>
            <Text style={{ fontWeight: "bold", color: "#92400E", marginBottom: 2 }}>
              Pemetaan Awal: {student.pemetaanAwal.skorAwal} / 100
            </Text>
            <Text style={{ color: "#475569" }}>{student.pemetaanAwal.capaianAwal || "-"}</Text>
          </View>
        )}

        {/* Panel Akumulasi Rata-Rata Indikator Program */}
        <View style={{ marginBottom: 10 }} wrap={false}>
          <View
            style={{
              backgroundColor: "#064E3B",
              paddingVertical: 6,
              paddingHorizontal: 10,
              borderTopLeftRadius: 5,
              borderTopRightRadius: 5,
            }}
          >
            <Text style={{ fontSize: 9, fontWeight: "bold", color: "#FFFFFF" }}>
              AKUMULASI RATA-RATA INDIKATOR PROGRAM
            </Text>
          </View>
          <View
            style={{
              border: "1px solid #CBD5E1",
              borderTop: "none",
              borderBottomLeftRadius: 5,
              borderBottomRightRadius: 5,
              paddingHorizontal: 10,
              paddingVertical: 4,
            }}
          >
            {student.indikatorLabels.map((lbl, idx) => {
              const score = Number(student.rataIndikator[idx] ?? 0);
              const clamped = Math.max(0, Math.min(100, score));
              const barColor =
                score >= 85 ? "#064E3B" : score >= 70 ? "#0D9488" : "#D97706";
              return (
                <View
                  key={lbl}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingVertical: 6,
                    borderBottom:
                      idx < student.indikatorLabels.length - 1
                        ? "1px solid #F1F5F9"
                        : "none",
                  }}
                >
                  <Text style={{ width: "52%", fontSize: 9, color: "#0F172A" }}>
                    {String(idx + 1).padStart(2, "0")}. {lbl}
                  </Text>
                  <Text
                    style={{
                      width: "18%",
                      textAlign: "right",
                      paddingRight: 10,
                      fontFamily: "Courier-Bold",
                      fontSize: 9,
                      color: "#064E3B",
                    }}
                  >
                    {score} / 100
                  </Text>
                  <View
                    style={{
                      width: "30%",
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: "#E2E8F0",
                    }}
                  >
                    <View
                      style={{
                        width: `${clamped}%`,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: barColor,
                      }}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        

        {/* Tabel Riwayat Pertemuan */}
        <Text
          style={{
            fontSize: 10,
            fontWeight: "bold",
            color: "#064E3B",
            marginBottom: 5,
            marginTop: 4,
          }}
        >
          Riwayat Evaluasi Pertemuan ({student.sessions.length})
        </Text>

        <View
          style={{
            flexDirection: "row",
            backgroundColor: "#064E3B",
            paddingVertical: 6,
            paddingHorizontal: 8,
            borderTopLeftRadius: 4,
            borderTopRightRadius: 4,
          }}
        >
          <Text style={{ width: "16%", fontSize: 8.5, fontWeight: "bold", color: "#FFFFFF" }}>
            Tanggal
          </Text>
          <Text style={{ width: "30%", fontSize: 8.5, fontWeight: "bold", color: "#FFFFFF" }}>
            Materi
          </Text>
          <Text style={{ width: "12%", fontSize: 8.5, fontWeight: "bold", color: "#FFFFFF" }}>
            Status
          </Text>
          <Text
            style={{
              width: "10%",
              fontSize: 8.5,
              fontWeight: "bold",
              color: "#FFFFFF",
              textAlign: "center",
            }}
          >
            Nilai
          </Text>
          <Text style={{ width: "32%", fontSize: 8.5, fontWeight: "bold", color: "#FFFFFF" }}>
            Catatan Pengajar
          </Text>
        </View>

        {student.sessions.length === 0 ? (
          <View
            style={{
              padding: 10,
              border: "1px solid #CBD5E1",
              borderTop: "none",
              borderBottomLeftRadius: 4,
              borderBottomRightRadius: 4,
            }}
          >
            <Text style={{ color: "#64748B", fontSize: 8.5 }}>
              Belum ada riwayat evaluasi pertemuan yang tercatat.
            </Text>
          </View>
        ) : (
          student.sessions.map((s, i) => (
            <View
              key={`${s.sessionDate}-${i}`}
              style={{
                flexDirection: "row",
                paddingVertical: 6,
                paddingHorizontal: 8,
                backgroundColor: i % 2 === 1 ? "#FAF8F5" : "#FFFFFF",
                borderLeft: "1px solid #CBD5E1",
                borderRight: "1px solid #CBD5E1",
                borderBottom: "1px solid #CBD5E1",
              }}
              wrap={false}
            >
              <Text style={{ width: "16%", fontSize: 8.5 }}>{s.sessionDate}</Text>
              <Text style={{ width: "30%", fontSize: 8.5 }}>{s.material}</Text>
              <Text
                style={{
                  width: "12%",
                  fontSize: 8.5,
                  fontWeight: "bold",
                  color:
                    s.attendance === "Hadir"
                      ? "#065F46"
                      : s.attendance === "Alpa"
                        ? "#9F1239"
                        : "#92400E",
                }}
              >
                {s.attendance}
              </Text>
              <Text
                style={{
                  width: "10%",
                  fontSize: 8.5,
                  textAlign: "center",
                  fontFamily: "Courier-Bold",
                  color: "#064E3B",
                }}
              >
                {s.averageScore}
              </Text>
              <Text style={{ width: "32%", fontSize: 8.5, color: "#475569" }}>
                {s.notes || "-"}
              </Text>
            </View>
          ))
        )}

        {/* Kolom Pengesahan / Tanda Tangan */}
        <View
          style={{
            marginTop: 18,
            flexDirection: "row",
            justifyContent: "flex-end",
          }}
          wrap={false}
        >
          <View style={{ width: 195, textAlign: "center" }}>
            <Text style={{ fontSize: 8, color: "#64748B" }}>
              Dokumen sah sistem {brand}
            </Text>
            <Text
              style={{
                fontSize: 8.5,
                color: "#334155",
                marginTop: 2,
                marginBottom: 28,
              }}
            >
              Pembimbing Akademik,
            </Text>
            <Text
              style={{
                fontSize: 9.5,
                fontWeight: "bold",
                color: "#0F172A",
                borderTop: "1px solid #94A3B8",
                paddingTop: 4,
              }}
            >
              {val(student.teacherName)}
            </Text>
          </View>
        </View>

        <Text
          style={styles.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            `${brand}  •  Rapor Santri (${student.studentCode})  •  Halaman ${pageNumber} dari ${totalPages}`
          }
        />
      </Page>
    </Document>
  );
}

export function PortalRecapRaporPdf({
  orgName,
  subtitle,
  students,
}: {
  orgName: string;
  subtitle: string;
  students: PortalRaporPdfStudent[];
}) {
  const brand = orgName || "Ngaji Connect";
  const printDate = new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });

  return (
    <Document title={`Rekap Rapor Santri — ${brand}`}>
      <Page size="A4" orientation="landscape" style={styles.page}>
        {/* Header Resmi Rekap */}
        <View
          style={{
            backgroundColor: "#064E3B",
            borderRadius: 6,
            paddingTop: 12,
            paddingBottom: 12,
            paddingHorizontal: 16,
            borderBottom: "3px solid #D4AF70",
            marginBottom: 12,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <View>
            <Text
              style={{
                fontSize: 7.5,
                fontWeight: "bold",
                color: "#FDE68A",
                letterSpacing: 1.1,
                marginBottom: 2,
              }}
            >
              REKAPITULASI AKADEMIK LEMBAGA
            </Text>
            <Text style={{ fontSize: 15, fontWeight: "bold", color: "#FFFFFF" }}>
              {brand} — Rekap Rapor Santri
            </Text>
            <Text style={{ fontSize: 8.5, color: "#D1FAE5", marginTop: 2 }}>
              {subtitle}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontSize: 9, fontWeight: "bold", color: "#FDE68A" }}>
              Total: {students.length} Santri
            </Text>
            <Text style={{ fontSize: 8, color: "#A7F3D0", marginTop: 2 }}>
              Dicetak: {printDate}
            </Text>
          </View>
        </View>

        {/* Header Tabel Gelap */}
        <View
          style={{
            flexDirection: "row",
            backgroundColor: "#064E3B",
            paddingVertical: 7,
            paddingHorizontal: 6,
            borderTopLeftRadius: 4,
            borderTopRightRadius: 4,
          }}
        >
          <Text style={{ width: "18%", fontSize: 8.5, fontWeight: "bold", color: "#FFFFFF" }}>
            Santri
          </Text>
          <Text style={{ width: "16%", fontSize: 8.5, fontWeight: "bold", color: "#FFFFFF" }}>
            Program
          </Text>
          <Text style={{ width: "13%", fontSize: 8.5, fontWeight: "bold", color: "#FFFFFF" }}>
            Pembimbing
          </Text>
          <Text
            style={{
              width: "10%",
              fontSize: 8.5,
              fontWeight: "bold",
              color: "#FFFFFF",
              textAlign: "center",
            }}
          >
            Hadir
          </Text>
          <Text
            style={{
              width: "11%",
              fontSize: 8.5,
              fontWeight: "bold",
              color: "#FFFFFF",
              textAlign: "center",
            }}
          >
            Skor Akhir
          </Text>
          <Text style={{ width: "16%", fontSize: 8.5, fontWeight: "bold", color: "#FFFFFF" }}>
            Predikat
          </Text>
          <Text style={{ width: "16%", fontSize: 8.5, fontWeight: "bold", color: "#FFFFFF" }}>
            Materi Terakhir
          </Text>
        </View>

        {students.map((s, index) => (
          <View
            key={s.studentCode}
            style={{
              flexDirection: "row",
              paddingVertical: 6,
              paddingHorizontal: 6,
              backgroundColor: index % 2 === 1 ? "#FAF8F5" : "#FFFFFF",
              borderLeft: "1px solid #CBD5E1",
              borderRight: "1px solid #CBD5E1",
              borderBottom: "1px solid #CBD5E1",
            }}
            wrap={false}
          >
            <Text style={{ width: "18%", fontSize: 8.5, fontWeight: "bold" }}>
              {s.name} ({s.gender})
            </Text>
            <Text style={{ width: "16%", fontSize: 8.5 }}>
              {s.programName} ({s.learningMode})
            </Text>
            <Text style={{ width: "13%", fontSize: 8.5 }}>{val(s.teacherName)}</Text>
            <Text style={{ width: "10%", fontSize: 8.5, textAlign: "center" }}>
              {s.totalHadir}/{s.totalSesi}
            </Text>
            <Text
              style={{
                width: "11%",
                fontSize: 8.5,
                textAlign: "center",
                fontFamily: "Courier-Bold",
                color: "#064E3B",
              }}
            >
              {s.skorAkhir}/100
            </Text>
            <Text style={{ width: "16%", fontSize: 8.5 }}>{s.predikatLabel}</Text>
            <Text style={{ width: "16%", fontSize: 8.5 }}>{val(s.materiTerakhir)}</Text>
          </View>
        ))}

        <Text
          style={styles.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            `${brand}  •  Rekap Penilaian (${students.length} santri)  •  Halaman ${pageNumber} dari ${totalPages}`
          }
        />
      </Page>
    </Document>
  );
}
