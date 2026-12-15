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
  return (
    <Document title={`Rapor ${student.name} — ${orgName}`}>
      <Page size="A4" style={styles.page}>
        <View style={{borderTop: "5px solid #064E3B", paddingTop: 14, borderBottom: "1px solid #D4AF70", marginBottom: 16}}>
        <Text style={{ fontSize: 18, fontWeight: "bold", color: "#064E3B", marginBottom: 3 }}>
          {orgName}
        </Text>
        <Text style={{ color: "#475569", marginBottom: 14, fontSize: 9 }}>
          {orgTagline} • WhatsApp Pengelola: {orgWa}
        </Text>
        <Text style={{ fontSize: 15, fontWeight: "bold", color: "#0F172A", marginBottom: 12 }}>
          RAPOR PERKEMBANGAN NGAJI SANTRI
        </Text>
        <Text style={{fontSize: 9, color: "#475569", marginBottom: 12}}>{student.studentCode}  |  Dicetak {new Date().toLocaleDateString("id-ID", {timeZone:"Asia/Jakarta"})}</Text>
        </View>

        {[
          ["Nama Santri", `${student.name} (${student.gender})`],
          ["Kode Santri", student.studentCode],
          ["Program", `${student.programName} (${student.learningMode})`],
          ["Frekuensi & Jadwal", `${student.meetingsPerWeek}x / minggu • ${student.schedulePreference || "-"}`],
          ["Pembimbing", student.teacherName || "Menunggu Penempatan"],
          ["Kehadiran", `${student.totalHadir} / ${student.totalSesi} pertemuan`],
          ["Nilai Akhir Otomatis", `${student.skorAkhir} / 100 — ${student.predikatLabel}`],
        ].map(([k, v]) => (
          <View style={{...styles.row, paddingHorizontal: 10, backgroundColor: "#FAF8F5"}} key={k} wrap={false}>
            <Text style={{ width: "36%", fontWeight: "bold", color: "#334155" }}>{k}</Text>
            <Text style={{ width: "64%", color: "#0F172A" }}>{val(v)}</Text>
          </View>
        ))}

        {student.pemetaanAwal && (
          <View style={{ marginTop: 12, padding: 8, backgroundColor: "#FAF8F5", borderRadius: 4 }}>
            <Text style={{ fontWeight: "bold", color: "#92400E", marginBottom: 2 }}>
              Pemetaan Awal: {student.pemetaanAwal.skorAwal} / 100
            </Text>
            <Text style={{ color: "#475569" }}>{student.pemetaanAwal.capaianAwal || "-"}</Text>
          </View>
        )}

        <Text style={{ ...styles.section, color: "#064E3B" }}>
          Akumulasi Rata-Rata Indikator Program
        </Text>
        {student.indikatorLabels.map((lbl, idx) => {
          const score = Number(student.rataIndikator[idx] ?? 0);
          return (
            <View style={styles.row} key={lbl} wrap={false}>
              <Text style={{ width: "54%" }}>{lbl}</Text>
              <Text style={{ width: "18%", textAlign:"right", paddingRight: 12, fontFamily:"Courier-Bold", color: "#064E3B" }}>
                {score} / 100
              </Text>
              <View style={{ width: "28%", height: 7, borderRadius: 4, backgroundColor: "#E2E8F0", marginTop: 3 }}>
                <View style={{ width: `${Math.max(0, Math.min(100, score))}%`, height: 7, borderRadius: 4, backgroundColor: "#064E3B" }} />
              </View>
            </View>
          );
        })}

        <View style={{ marginTop: 12 }} wrap={false}>
          <Text style={{ ...styles.section, marginTop: 4, color: "#064E3B" }}>
            Ringkasan Pertemuan Terakhir
          </Text>
          <Text style={{ fontWeight: "bold", marginBottom: 2 }}>{student.materiTerakhir}</Text>
          <Text style={{ color: "#475569" }}>{student.catatanTerakhir}</Text>
        </View>

        <Text style={{ ...styles.section, color: "#064E3B" }}>
          Riwayat Pertemuan ({student.sessions.length})
        </Text>
        <View style={{ ...styles.row, backgroundColor: "#ECFDF5", paddingHorizontal: 6 }}>
          <Text style={{ width: "16%", fontWeight: "bold" }}>Tanggal</Text>
          <Text style={{ width: "30%", fontWeight: "bold" }}>Materi</Text>
          <Text style={{ width: "12%", fontWeight: "bold" }}>Status</Text>
          <Text style={{ width: "10%", fontWeight: "bold" }}>Nilai</Text>
          <Text style={{ width: "32%", fontWeight: "bold" }}>Catatan</Text>
        </View>
        {student.sessions.length === 0 ? (
          <Text style={{ color: "#64748B", marginTop: 6 }}>Belum ada riwayat evaluasi pertemuan.</Text>
        ) : (
          student.sessions.map((s, i) => (
            <View style={{ ...styles.row, paddingHorizontal: 6, backgroundColor: i % 2 ? "#FAF8F5" : "#FFFFFF" }} key={`${s.sessionDate}-${i}`} wrap={false}>
              <Text style={{ width: "16%" }}>{s.sessionDate}</Text>
              <Text style={{ width: "30%" }}>{s.material}</Text>
              <Text style={{ width: "12%" }}>{s.attendance}</Text>
              <Text style={{ width: "10%", textAlign:"center", fontFamily:"Courier-Bold" }}>{s.averageScore}</Text>
              <Text style={{ width: "32%", color: "#475569" }}>{s.notes}</Text>
            </View>
          ))
        )}

        <Text style={styles.footer} fixed render={({pageNumber,totalPages})=>`${orgName || "Ngaji Connect"}  |  ${student.studentCode}  |  Halaman ${pageNumber} / ${totalPages}`}/>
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
  return (
    <Document title={`Rekap Rapor Santri — ${orgName}`}>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <Text style={{ fontSize: 18, fontWeight: "bold", color: "#064E3B", borderTop: "5px solid #064E3B", paddingTop: 14, marginBottom: 8 }}>
          {orgName || "Ngaji Connect"} — Rekap Rapor Santri
        </Text>
        <Text style={{ fontSize: 9, color: "#475569", marginBottom: 14 }}>{subtitle}</Text>
        <View style={{ ...styles.row, backgroundColor: "#ECFDF5", paddingHorizontal: 4 }}>
          <Text style={{ width: "18%", fontWeight: "bold" }}>Santri</Text>
          <Text style={{ width: "15%", fontWeight: "bold" }}>Program &amp; Mode</Text>
          <Text style={{ width: "14%", fontWeight: "bold" }}>Pembimbing</Text>
          <Text style={{ width: "10%", fontWeight: "bold" }}>Sesi/Hadir</Text>
          <Text style={{ width: "11%", fontWeight: "bold" }}>Nilai Akhir</Text>
          <Text style={{ width: "16%", fontWeight: "bold" }}>Predikat</Text>
          <Text style={{ width: "16%", fontWeight: "bold" }}>Materi Terakhir</Text>
        </View>
        {students.map((s, index) => (
          <View style={{ ...styles.row, paddingHorizontal: 4, backgroundColor: index % 2 ? "#FAF8F5" : "#FFFFFF" }} key={s.studentCode} wrap={false}>
            <Text style={{ width: "18%" }}>
              {s.name} ({s.gender})
            </Text>
            <Text style={{ width: "15%" }}>
              {s.programName} ({s.meetingsPerWeek}x/mg)
            </Text>
            <Text style={{ width: "14%" }}>{s.teacherName || "-"}</Text>
            <Text style={{ width: "10%" }}>
              {s.totalHadir}/{s.totalSesi}
            </Text>
            <Text style={{ width: "11%", fontFamily: "Courier-Bold", color: "#064E3B" }}>
              {s.skorAkhir}/100
            </Text>
            <Text style={{ width: "16%" }}>{s.predikatLabel}</Text>
            <Text style={{ width: "16%" }}>{s.materiTerakhir}</Text>
          </View>
        ))}
        <Text style={styles.footer} fixed render={({pageNumber,totalPages})=>`${orgName || "Ngaji Connect"}  |  ${students.length} santri  |  Halaman ${pageNumber} / ${totalPages}`}/>
      </Page>
    </Document>
  );
}
