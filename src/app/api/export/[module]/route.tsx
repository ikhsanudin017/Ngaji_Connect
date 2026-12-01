import { renderToBuffer } from "@react-pdf/renderer";
import ExcelJS from "exceljs";
import Papa from "papaparse";
import { requireActor } from "@/lib/auth";
import { errorResponse, fail } from "@/lib/errors";
import { listModule, checkModule } from "@/services/catalog";
import { safeCell } from "@/lib/domain";
import { labels } from "@/lib/modules";
import { ReportPdf, ReceiptPdf, TablePdf } from "@/components/pdf";
import { publicOrganization } from "@/services/settings";
export const runtime = "nodejs";
export async function GET(
  request: Request,
  context: { params: Promise<{ module: string }> },
) {
  try {
    const actor = await requireActor();
    const { module } = await context.params;
    const meta = checkModule(actor, module);
    const params = new URL(request.url).searchParams;
    const format = params.get("format") ?? "csv";
    const result = await listModule(actor, module, params, true);
    const headers = {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    };
    if (params.has("id") && (module === "rapor" || module === "pembayaran")) {
      const row = result.rows[0];
      if (!row) fail(404, "Dokumen tidak ditemukan");
      if (module === "pembayaran" && row.status !== "VERIFIED")
        fail(400, "Kuitansi tersedia setelah verifikasi");
      const doc =
        module === "rapor" ? (
          <ReportPdf
            snapshot={row.snapshot as Record<string, unknown>}
            title={String(row.title)}
          />
        ) : (
          <ReceiptPdf payment={row} organization={await publicOrganization()} />
        );
      const buffer = await renderToBuffer(doc);
      return new Response(new Uint8Array(buffer), {
        headers: {
          ...headers,
          "Content-Type": "application/pdf",
          "Content-Disposition": `inline; filename="${module}-${row.id}.pdf"`,
        },
      });
    }
    if (result.total > 5000)
      fail(
        400,
        "Maksimal export 5.000 baris. Persempit filter terlebih dahulu.",
      );
    const keys = meta.columns,
      rows = result.rows.map((r) => keys.map((k) => safeCell(r[k]))),
      titles = keys.map((k) => labels[k] ?? k);
    if (format === "pdf") {
      const buffer = await renderToBuffer(
        <TablePdf title={meta.title} headers={titles} rows={rows} />,
      );
      return new Response(new Uint8Array(buffer), {
        headers: {
          ...headers,
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${module}.pdf"`,
        },
      });
    }
    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook(),
        sheet = workbook.addWorksheet(meta.title.slice(0, 31));
      sheet.addRow(titles);
      sheet.addRows(rows);
      sheet.getRow(1).font = { bold: true };
      sheet.columns.forEach((c) => (c.width = 24));
      const buffer = await workbook.xlsx.writeBuffer();
      return new Response(new Uint8Array(buffer), {
        headers: {
          ...headers,
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${module}.xlsx"`,
        },
      });
    }
    if (format !== "csv") fail(400, "Format export tidak didukung");
    return new Response(
      "\uFEFF" + Papa.unparse({ fields: titles, data: rows }),
      {
        headers: {
          ...headers,
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${module}.csv"`,
        },
      },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
