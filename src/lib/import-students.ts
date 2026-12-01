import ExcelJS from "exceljs";
import Papa from "papaparse";
import { fromBuffer } from "yauzl";
import { fail } from "./errors";

export const studentImportColumns = [
  "name",
  "username",
  "email",
  "temporary_password",
  "gender",
  "guardian_name",
  "whatsapp",
  "start_date",
  "end_date",
  "level",
  "monthly_fee",
];

async function inspectWorkbookArchive(buffer: Buffer) {
  await new Promise<void>((resolve, reject) => {
    fromBuffer(
      buffer,
      { lazyEntries: true, validateEntrySizes: true },
      (error, zip) => {
        if (error || !zip) {
          reject(new Error("INVALID_XLSX_ARCHIVE"));
          return;
        }
        let total = 0,
          expanded = 0,
          count = 0,
          hasWorkbook = false;
        zip.on("error", reject);
        zip.on("end", () =>
          hasWorkbook ? resolve() : reject(new Error("WORKBOOK_MISSING")),
        );
        zip.on("entry", (entry) => {
          count++;
          total += entry.uncompressedSize;
          if (
            count > 200 ||
            total > 20 * 1024 * 1024 ||
            entry.isEncrypted() ||
            entry.fileName.includes("..") ||
            entry.fileName.endsWith("vbaProject.bin")
          ) {
            zip.close();
            reject(new Error("UNSAFE_OR_LARGE_WORKBOOK"));
            return;
          }
          if (entry.fileName === "xl/workbook.xml") hasWorkbook = true;
          // Stream every entry: central-directory sizes alone can be forged.
          zip.openReadStream(entry, (streamError, stream) => {
            if (streamError || !stream) {
              zip.close();
              reject(streamError ?? new Error("INVALID_XLSX_ENTRY"));
              return;
            }
            stream.on("data", (chunk: Buffer) => {
              expanded += chunk.length;
              if (expanded > 20 * 1024 * 1024) {
                stream.destroy(new Error("WORKBOOK_EXPANSION_LIMIT"));
              }
            });
            stream.on("error", (error) => {
              zip.close();
              reject(error);
            });
            stream.on("end", () => zip.readEntry());
          });
        });
        zip.readEntry();
      },
    );
  });
}

export async function parseStudentImport(
  buffer: Buffer,
  format: "csv" | "xlsx",
): Promise<Record<string, string>[]> {
  if (buffer.length > (format === "xlsx" ? 2 * 1024 * 1024 : 512 * 1024))
    fail(
      413,
      format === "xlsx" ? "Excel maksimal 2 MB" : "CSV maksimal 512 KB",
    );
  let records: Record<string, string>[];
  if (format === "csv") {
    const parsed = Papa.parse<Record<string, string>>(buffer.toString("utf8"), {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
    });
    if (parsed.errors.length)
      fail(400, "CSV tidak valid. Periksa pemisah koma dan header.");
    records = parsed.data;
  } else {
    try {
      await inspectWorkbookArchive(buffer);
    } catch {
      fail(
        400,
        "Berkas Excel tidak valid, terlalu kompleks, terenkripsi, atau mengandung macro.",
      );
    }
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(
        buffer as unknown as Parameters<typeof workbook.xlsx.load>[0],
      );
    } catch {
      fail(400, "Excel tidak dapat dibaca");
    }
    if (workbook.worksheets.length !== 1)
      fail(400, "Gunakan satu worksheet untuk import santri");
    const sheet = workbook.worksheets[0];
    if (sheet.rowCount > 101 || sheet.columnCount > 20)
      fail(400, "Excel maksimal 100 baris data dan 20 kolom");
    const headers = sheet.getRow(1).values as ExcelJS.CellValue[];
    const keys = headers.slice(1).map((v) => String(v ?? "").trim());
    if (new Set(keys).size !== keys.length)
      fail(400, "Header Excel tidak boleh duplikat");
    records = [];
    for (let i = 2; i <= sheet.rowCount; i++) {
      const row: Record<string, string> = {};
      let nonempty = false;
      keys.forEach((key, j) => {
        const cell = sheet.getRow(i).getCell(j + 1),
          value = cell.value;
        if (
          value !== null &&
          typeof value === "object" &&
          !(value instanceof Date)
        )
          fail(
            400,
            `Baris ${i}: gunakan nilai biasa tanpa formula, hyperlink, atau rich text`,
          );
        row[key] =
          value instanceof Date
            ? value.toISOString().slice(0, 10)
            : String(value ?? "").trim();
        if (row[key]) nonempty = true;
      });
      if (nonempty) records.push(row);
    }
  }
  if (!records.length || records.length > 100)
    fail(400, "Import harus berisi 1–100 santri");
  const required = [
    "name",
    "username",
    "temporary_password",
    "gender",
    "start_date",
    "level",
    "monthly_fee",
  ];
  if (required.some((key) => !Object.hasOwn(records[0], key)))
    fail(400, `Kolom wajib: ${required.join(", ")}`);
  return records;
}
