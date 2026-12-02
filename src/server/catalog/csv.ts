// Minimal RFC 4180 CSV parser for the catalog exports in prisma/data/.
// Handles quoted fields, escaped quotes (""), commas and newlines inside quotes,
// CRLF line endings and a leading byte order mark.

export type CsvRow = Record<string, string>;

export function parseCsvRecords(text: string): string[][] {
  const input = text.startsWith("﻿") ? text.slice(1) : text;
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      record.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      record.push(field);
      records.push(record);
      record = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    throw new Error("CSV ends inside a quoted field");
  }
  if (field !== "" || record.length > 0) {
    record.push(field);
    records.push(record);
  }

  // Drop blank lines (a record with one empty field).
  return records.filter((r) => !(r.length === 1 && r[0] === ""));
}

/** Parses CSV text with a header row into objects keyed by column name. */
export function parseCsv(text: string): CsvRow[] {
  const [header, ...rows] = parseCsvRecords(text);
  if (!header) return [];
  const columns = header.map((h) => h.trim());

  return rows.map((values, index) => {
    if (values.length !== columns.length) {
      throw new Error(
        `CSV row ${index + 2} has ${values.length} fields, expected ${columns.length}`,
      );
    }
    const row: CsvRow = {};
    columns.forEach((column, i) => {
      row[column] = values[i];
    });
    return row;
  });
}
