import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { money } from "@/lib/domain";
const styles = StyleSheet.create({
  page: {
    padding: 42,
    fontSize: 10,
    color: "#123C51",
    fontFamily: "Helvetica",
  },
  brand: { fontSize: 22, fontWeight: "bold", marginBottom: 5 },
  subtitle: { color: "#64748B", marginBottom: 22 },
  title: { fontSize: 17, marginBottom: 15 },
  section: { marginTop: 16, marginBottom: 6, fontSize: 12, fontWeight: "bold" },
  row: {
    flexDirection: "row",
    borderBottom: "1px solid #E2E8F0",
    paddingVertical: 7,
  },
  cell: { flex: 1, paddingRight: 8 },
  muted: { color: "#64748B" },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 42,
    right: 42,
    fontSize: 8,
    color: "#64748B",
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
                    backgroundColor: "#0891B2",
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
          Dokumen pribadi • Diunduh melalui portal NgajiConnect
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
          NgajiConnect • Laporan pribadi
        </Text>
      </Page>
    </Document>
  );
}
