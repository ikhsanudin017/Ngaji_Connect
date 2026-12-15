import { sql } from "drizzle-orm";
import { renderToBuffer } from "@react-pdf/renderer";
import ExcelJS from "exceljs";
import { getDb } from "@/db";
import { studentScope } from "@/lib/access";
import { requireActor } from "@/lib/auth";
import { safeCell } from "@/lib/domain";
import { errorResponse, fail } from "@/lib/errors";
import {
  computeAutomatedEvaluation,
  DEFAULT_PORTAL_PROGRAMS,
  toUiGender,
  type SessionEvaluationItem,
} from "@/lib/portal";
import { uuid } from "@/lib/validation";
import { getPublicPortalData } from "@/services/portal";
import {
  PortalRecapRaporPdf,
  PortalStudentRaporPdf,
  type PortalRaporPdfStudent,
} from "@/components/pdf";

export const runtime = "nodejs";

function parseScores(raw: unknown): number[] {
  if (!raw) return [80, 80, 80];
  if (Array.isArray(raw)) return raw.map((v) => Number(v) || 0);
  if (typeof raw === "string") {
    try {
      const arr = JSON.parse(raw) as unknown[];
      return Array.isArray(arr) ? arr.map((v) => Number(v) || 0) : [80, 80, 80];
    } catch {
      return [80, 80, 80];
    }
  }
  return [80, 80, 80];
}


function createRaporDocument(students: PortalRaporPdfStudent[], settings: {name:string;tagline:string;whatsapp:string}) {
  return students.length === 1 ? (
        <PortalStudentRaporPdf
          orgName={settings.name || "Ngaji Connect"}
          orgTagline={settings.tagline}
          orgWa={settings.whatsapp}
          student={students[0]}
        />
      ) : (
        <PortalRecapRaporPdf
          orgName={settings.name || "Ngaji Connect"}
          subtitle={`Rekap Penilaian ${students.length} Santri • ${settings.tagline}`}
          students={students}
        />
      );
}

function styleReportSheet(sheet: ExcelJS.Worksheet, title: string, brand: string, widths: number[], numeric: number[]) {
  sheet.spliceRows(1, 0, [safeCell(brand || "Ngaji Connect")], [title], ["Dicetak " + new Date().toLocaleDateString("id-ID", {timeZone:"Asia/Jakarta"})], []);
  for (const n of [1,2,3]) sheet.mergeCells(n,1,n,widths.length);
  sheet.getRow(1).font={name:"Arial",bold:true,size:18,color:{argb:"FF064E3B"}};
  sheet.getRow(1).height=32;
  sheet.getRow(2).font={name:"Arial",bold:true,size:13};
  sheet.getRow(2).height=24;
  sheet.getRow(3).font={name:"Arial",size:10,color:{argb:"FF475569"}};
  sheet.getRow(5).height=36;
  sheet.views=[{state:"frozen",ySplit:5,showGridLines:false}];
  sheet.autoFilter={from:{row:5,column:1},to:{row:5,column:widths.length}};
  widths.forEach((width,i)=>{sheet.getColumn(i+1).width=width;});
  sheet.eachRow((row,n)=>{
    if(n<5)return;
    row.eachCell({includeEmpty:true},(cell,c)=>{
      cell.font={name:"Arial",size:11,bold:n===5,color:{argb:n===5?"FFFFFFFF":"FF0F172A"}};
      cell.alignment={vertical:"middle",wrapText:true,horizontal:numeric.includes(c)?"center":"left"};
      cell.fill={type:"pattern",pattern:"solid",fgColor:{argb:n===5?"FF064E3B":n%2===0?"FFFAF8F5":"FFFFFFFF"}};
      cell.border={bottom:{style:"hair",color:{argb:"FFE2E8F0"}}};
      if(n>5 && typeof cell.value==="number") cell.numFmt="0.##";
    });
    if(n>5) {
      const values = Array.isArray(row.values) ? row.values : [];
      row.height=Math.max(32,...values.map((v,i)=>Math.ceil(String(v??"").length/(widths[i-1]||20))*16+12));
    }
  });
  sheet.pageSetup={orientation:"landscape",paperSize:9,fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:"1:5"};
  sheet.headerFooter={oddFooter:"&L"+(brand||"Ngaji Connect")+"&RHalaman &P / &N"};
}

export async function GET(request: Request) {
  try {
    const actor = await requireActor();
    const url = new URL(request.url);
    const format = (url.searchParams.get("format") || "pdf").toLowerCase();
    if (format !== "pdf" && format !== "xlsx") {
      fail(400, "Format ekspor harus pdf atau xlsx");
    }

    const requestedStudentId = url.searchParams.get("studentId")?.trim() || "";
    if (requestedStudentId) uuid.parse(requestedStudentId);

    const db = getDb();
    const publicData = await getPublicPortalData();
    const programMap = new Map(publicData.programs.map((p) => [p.id, p]));
    const fallbackProgram = publicData.programs[0];

    let studentRows: Record<string, unknown>[] = [];
    if (actor.role === "SUPER_ADMIN" || actor.role === "BENDAHARA") {
      studentRows = (
        await db.execute(
          sql`select sp.id, sp.student_code, sp.gender, sp.program_id, sp.level,
                     sp.learning_mode, sp.meetings_per_week, sp.schedule_preference,
                     sp.initial_achievement, sp.initial_score, u.name,
                     (select tu.name from teacher_students ts join teacher_profiles tp on tp.id=ts.teacher_id join users tu on tu.id=tp.user_id where ts.student_id=sp.id order by ts.created_at desc limit 1) as teacher_name
              from student_profiles sp
              join users u on u.id = sp.user_id
              where u.active = true and sp.status <> 'NONAKTIF'
                ${requestedStudentId ? sql`and sp.id = ${requestedStudentId}` : sql``}
              order by u.name asc`,
        )
      ).rows;
    } else if (actor.role === "PENGAJAR") {
      studentRows = (
        await db.execute(
          sql`select sp.id, sp.student_code, sp.gender, sp.program_id, sp.level,
                     sp.learning_mode, sp.meetings_per_week, sp.schedule_preference,
                     sp.initial_achievement, sp.initial_score, u.name,
                     ${actor.name} as teacher_name
              from teacher_students ts
              join teacher_profiles tp on tp.id = ts.teacher_id
              join student_profiles sp on sp.id = ts.student_id
              join users u on u.id = sp.user_id
              where tp.user_id = ${actor.id} and u.active = true and sp.status <> 'NONAKTIF'
                ${requestedStudentId ? sql`and sp.id = ${requestedStudentId}` : sql``}
              order by u.name asc`,
        )
      ).rows;
    } else {
      studentRows = (
        await db.execute(
          sql`select sp.id, sp.student_code, sp.gender, sp.program_id, sp.level,
                     sp.learning_mode, sp.meetings_per_week, sp.schedule_preference,
                     sp.initial_achievement, sp.initial_score, u.name,
                     (select tu.name from teacher_students ts join teacher_profiles tp on tp.id=ts.teacher_id join users tu on tu.id=tp.user_id where ts.student_id=sp.id order by ts.created_at desc limit 1) as teacher_name
              from student_profiles sp
              join users u on u.id = sp.user_id
              where u.active = true and sp.status <> 'NONAKTIF'
                and ${studentScope(actor, sql`sp.id`)}
                ${requestedStudentId ? sql`and sp.id = ${requestedStudentId}` : sql``}
              order by sp.created_at desc`,
        )
      ).rows;
    }

    if (studentRows.length === 0) {
      fail(404, "Data rapor santri tidak ditemukan atau Anda tidak memiliki akses");
    }

    const studentIds = studentRows.map((s) => String(s.id));
    const evalRows = (
      await db.execute(
        sql`select id, student_id, teacher_id, session_date, material, attendance, indicator_scores, average_score, notes
            from session_evaluations
            where student_id in (${sql.join(studentIds.map((id) => sql`${id}::uuid`), sql`, `)})
            order by session_date desc, created_at desc`,
      )
    ).rows;

    const evalsByStudent = new Map<string, SessionEvaluationItem[]>();
    for (const r of evalRows) {
      const item: SessionEvaluationItem = {
        id: String(r.id),
        studentId: String(r.student_id),
        teacherId: String(r.teacher_id),
        sessionDate: String(r.session_date),
        material: String(r.material),
        attendance: String(r.attendance || "Hadir"),
        indicatorScores: parseScores(r.indicator_scores),
        averageScore: Number(r.average_score || 0),
        notes: String(r.notes ?? ""),
      };
      const arr = evalsByStudent.get(item.studentId) ?? [];
      arr.push(item);
      evalsByStudent.set(item.studentId, arr);
    }

    const students: PortalRaporPdfStudent[] = studentRows.map((s) => {
      const id = String(s.id);
      const prog = (s.program_id ? programMap.get(String(s.program_id)) : undefined) ?? fallbackProgram;
      const sessions = evalsByStudent.get(id) ?? [];
      const autoEval = computeAutomatedEvaluation({
        sessions,
        initialAchievement: s.initial_achievement ? String(s.initial_achievement) : null,
        initialScore:
          s.initial_score !== null && s.initial_score !== undefined ? Number(s.initial_score) : null,
        indicators: prog?.indicators ?? DEFAULT_PORTAL_PROGRAMS[0].indicators,
      });
      return {
        studentCode: String(s.student_code),
        name: String(s.name),
        gender: toUiGender(String(s.gender)),
        programName: prog?.name ?? String(s.level ?? "Ngaji Privat"),
        teacherName: s.teacher_name ? String(s.teacher_name) : "",
        learningMode: String(s.learning_mode || "Online"),
        meetingsPerWeek: Number(s.meetings_per_week ?? 2),
        schedulePreference: String(s.schedule_preference ?? ""),
        totalSesi: autoEval.totalSesi,
        totalHadir: autoEval.totalHadir,
        skorAkhir: autoEval.skorAkhir,
        predikatLabel: autoEval.predikat.label,
        indikatorLabels: autoEval.indikatorLabels,
        rataIndikator: autoEval.rataIndikator,
        pemetaanAwal: autoEval.pemetaanAwal,
        materiTerakhir: autoEval.materiTerakhir,
        catatanTerakhir: autoEval.catatanTerakhir,
        sessions: sessions.map((ses) => ({
          sessionDate: ses.sessionDate,
          material: ses.material,
          attendance: ses.attendance,
          averageScore: ses.averageScore,
          notes: ses.notes,
        })),
      };
    });

    const baseHeaders = {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    };

    const fileSlug =
      students.length === 1
        ? `rapor-${students[0].name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
        : `rekap-rapor-santri`;

    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();
      const summarySheet = workbook.addWorksheet("Rekap Rapor Santri");
      const headers = [
        "Kode Santri",
        "Nama Santri",
        "Gender",
        "Program",
        "Mode",
        "Frekuensi/Minggu",
        "Jadwal Disepakati",
        "Pembimbing",
        "Total Pertemuan",
        "Hadir",
        "Pemetaan Awal",
        "Indikator 1",
        "Nilai Indikator 1",
        "Indikator 2",
        "Nilai Indikator 2",
        "Indikator 3",
        "Nilai Indikator 3",
        "Nilai Akhir Otomatis",
        "Predikat",
        "Materi Terakhir",
        "Catatan Terakhir",
      ];
      summarySheet.addRow(headers);
      summarySheet.getRow(1).font = { bold: true };
      for (const s of students) {
        summarySheet.addRow([
          safeCell(s.studentCode),
          safeCell(s.name),
          safeCell(s.gender),
          safeCell(s.programName),
          safeCell(s.learningMode),
          safeCell(`${s.meetingsPerWeek}x / minggu`),
          safeCell(s.schedulePreference),
          safeCell(s.teacherName || "-"),
          s.totalSesi,
          s.totalHadir,
          safeCell(
            s.pemetaanAwal
              ? `${s.pemetaanAwal.skorAwal}/100 (${s.pemetaanAwal.capaianAwal})`
              : "-",
          ),
          safeCell(s.indikatorLabels[0] ?? "Indikator 1"),
          s.rataIndikator[0] ?? 0,
          safeCell(s.indikatorLabels[1] ?? "Indikator 2"),
          s.rataIndikator[1] ?? 0,
          safeCell(s.indikatorLabels[2] ?? "Indikator 3"),
          s.rataIndikator[2] ?? 0,
          s.skorAkhir,
          safeCell(s.predikatLabel),
          safeCell(s.materiTerakhir),
          safeCell(s.catatanTerakhir),
        ]);
      }
      summarySheet.columns.forEach((c) => {
        c.width = 22;
      });

      const historySheet = workbook.addWorksheet("Riwayat Pertemuan");
      historySheet.addRow([
        "Tanggal",
        "Nama Santri",
        "Program",
        "Pembimbing",
        "Materi",
        "Kehadiran",
        "Nilai Sesi",
        "Catatan",
      ]);
      historySheet.getRow(1).font = { bold: true };
      for (const s of students) {
        for (const ses of s.sessions) {
          historySheet.addRow([
            safeCell(ses.sessionDate),
            safeCell(s.name),
            safeCell(s.programName),
            safeCell(s.teacherName || "-"),
            safeCell(ses.material),
            safeCell(ses.attendance),
            ses.averageScore,
            safeCell(ses.notes),
          ]);
        }
      }
      historySheet.columns.forEach((c) => {
        c.width = 22;
      });

      styleReportSheet(summarySheet, "REKAP RAPOR SANTRI", publicData.settings.name, [18,28,12,24,14,18,30,26,16,12,36,26,16,26,16,26,16,18,22,36,44], [1,6,9,10,13,15,17,18]);
      styleReportSheet(historySheet, "RIWAYAT PERTEMUAN", publicData.settings.name, [16,28,24,26,42,16,14,52], [1,6,7]);
      const buf = await workbook.xlsx.writeBuffer();
      return new Response(new Uint8Array(buf), {
        headers: {
          ...baseHeaders,
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${fileSlug}.xlsx"`,
        },
      });
    }

    const pdfDoc = createRaporDocument(students, publicData.settings);
    const buffer = await renderToBuffer(pdfDoc);
    return new Response(new Uint8Array(buffer), {
      headers: {
        ...baseHeaders,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileSlug}.pdf"`,
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
