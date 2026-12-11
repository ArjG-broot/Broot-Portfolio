import mammoth from "mammoth";
import path from "node:path";
import * as XLSX from "xlsx";
import {
  type JdAllowedExtension,
  isAllowedJdExtension,
  jdExtensionFromFilename,
} from "@/lib/recruiter-jd-constants";

export class DocumentExtractError extends Error {
  readonly code:
    | "unsupported"
    | "empty"
    | "corrupt"
    | "password"
    | "no_text"
    | "too_large";

  constructor(
    code: DocumentExtractError["code"],
    message: string,
  ) {
    super(message);
    this.name = "DocumentExtractError";
    this.code = code;
  }
}

export type DocumentExtractionResult = {
  filename: string;
  extension: JdAllowedExtension;
  text: string;
  warnings: string[];
};

type ExtractBufferOptions = {
  filename: string;
  maxChars?: number;
};

async function loadPdfParse(): Promise<
  (buffer: Buffer) => Promise<{ text: string; numpages: number }>
> {
  const mod = (await import("pdf-parse")) as unknown as {
    default?: unknown;
    PDFParse?: new (opts: { data: Uint8Array }) => {
      getText: () => Promise<{ text?: string; total?: number }>;
      destroy: () => Promise<void>;
    };
  };

  if (typeof mod.PDFParse === "function") {
    const PdfParseClass = mod.PDFParse;
    return async (buffer: Buffer) => {
      const parser = new PdfParseClass({ data: new Uint8Array(buffer) });
      try {
        const result = await parser.getText();
        return {
          text: typeof result.text === "string" ? result.text : "",
          numpages: typeof result.total === "number" ? result.total : 0,
        };
      } finally {
        await parser.destroy().catch(() => {});
      }
    };
  }

  const fn = mod.default ?? mod;
  if (typeof fn !== "function") {
    throw new DocumentExtractError(
      "corrupt",
      "PDF parser is unavailable on the server.",
    );
  }
  return fn as (buffer: Buffer) => Promise<{ text: string; numpages: number }>;
}

export async function extractDocxTextFromBuffer(
  buffer: Buffer,
): Promise<string> {
  const extracted = await mammoth.convertToMarkdown({
    buffer,
  } as unknown as { path: string });
  const extractionError = extracted.messages.find(
    (message) => message.type === "error",
  );
  if (extractionError) {
    throw new DocumentExtractError(
      "corrupt",
      "DOCX text could not be extracted.",
    );
  }
  const text = extracted.value.trim();
  if (!text) {
    throw new DocumentExtractError(
      "empty",
      "DOCX extraction produced no text.",
    );
  }
  return text;
}

function truncateText(text: string, maxChars: number): { text: string; trimmed: boolean } {
  if (text.length <= maxChars) return { text, trimmed: false };
  return {
    text: `${text.slice(0, maxChars)}\n\n[Document truncated for length.]`,
    trimmed: true,
  };
}

function sheetToStructuredText(sheet: XLSX.WorkSheet, sheetName: string): string {
  const rows = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(
    sheet,
    { header: 1, defval: "" },
  );
  if (rows.length === 0) {
    return `Worksheet: ${sheetName}\n(empty worksheet)`;
  }

  const normalized = rows.map((row) =>
    row.map((cell) => {
      if (cell === null || cell === undefined) return "";
      return String(cell).trim();
    }),
  );

  const nonEmptyRows = normalized.filter((row) =>
    row.some((cell) => cell.length > 0),
  );
  if (nonEmptyRows.length === 0) {
    return `Worksheet: ${sheetName}\n(empty worksheet)`;
  }

  const header = nonEmptyRows[0];
  const headerIsLabels = header.some((cell) => cell.length > 0);
  const dataRows = headerIsLabels ? nonEmptyRows.slice(1) : nonEmptyRows;
  const headers = headerIsLabels
    ? header.map((cell, index) => cell || `Column ${index + 1}`)
    : header.map((_, index) => `Column ${index + 1}`);

  const lines: string[] = [`Worksheet: ${sheetName}`, ""];
  if (headerIsLabels) {
    lines.push(`| ${headers.join(" | ")} |`);
    lines.push(`| ${headers.map(() => "---").join(" | ")} |`);
    for (const row of dataRows) {
      if (!row.some((cell) => cell.length > 0)) continue;
      const cells = headers.map((_, index) => row[index] ?? "");
      lines.push(`| ${cells.join(" | ")} |`);
    }
  } else {
    for (const row of nonEmptyRows) {
      lines.push(row.filter(Boolean).join(" · "));
    }
  }

  return lines.join("\n");
}

function extractSpreadsheetText(buffer: Buffer, filename: string): string {
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, {
      type: "buffer",
      cellDates: true,
      dense: false,
    });
  } catch {
    throw new DocumentExtractError(
      "corrupt",
      `${filename}: spreadsheet could not be read.`,
    );
  }

  const sheetNames = workbook.SheetNames.filter((name) => {
    const sheet = workbook.Sheets[name];
    return sheet !== undefined;
  });

  if (sheetNames.length === 0) {
    throw new DocumentExtractError(
      "empty",
      `${filename}: workbook has no readable worksheets.`,
    );
  }

  const sections = sheetNames.map((name) =>
    sheetToStructuredText(workbook.Sheets[name]!, name),
  );
  const combined = sections.join("\n\n");
  if (!combined.trim()) {
    throw new DocumentExtractError(
      "empty",
      `${filename}: spreadsheet contains no extractable text.`,
    );
  }
  return combined;
}

function extractCsvText(buffer: Buffer, filename: string): string {
  try {
    const workbook = XLSX.read(buffer, { type: "buffer", raw: false });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      throw new DocumentExtractError(
        "empty",
        `${filename}: CSV file is empty.`,
      );
    }
    return sheetToStructuredText(workbook.Sheets[sheetName]!, "CSV");
  } catch (error) {
    if (error instanceof DocumentExtractError) throw error;
    throw new DocumentExtractError(
      "corrupt",
      `${filename}: CSV could not be parsed.`,
    );
  }
}

async function extractByExtension(
  buffer: Buffer,
  ext: JdAllowedExtension,
  filename: string,
): Promise<{ text: string; warnings: string[] }> {
  const warnings: string[] = [];

  switch (ext) {
    case ".txt": {
      const text = buffer.toString("utf8").replace(/^\uFEFF/, "").trim();
      if (!text) {
        throw new DocumentExtractError(
          "empty",
          `${filename}: text file is empty.`,
        );
      }
      return { text, warnings };
    }
    case ".docx":
      return { text: await extractDocxTextFromBuffer(buffer), warnings };
    case ".doc":
      throw new DocumentExtractError(
        "unsupported",
        `${filename}: legacy .doc is not supported. Save as .docx and upload again.`,
      );
    case ".pdf": {
      const pdfParse = await loadPdfParse();
      let parsed: { text: string; numpages: number };
      try {
        parsed = await pdfParse(buffer);
      } catch (error) {
        const message =
          error instanceof Error ? error.message.toLowerCase() : "";
        if (message.includes("password")) {
          throw new DocumentExtractError(
            "password",
            `${filename}: PDF is password-protected.`,
          );
        }
        throw new DocumentExtractError(
          "corrupt",
          `${filename}: PDF could not be read.`,
        );
      }
      const text = parsed.text.replace(/\s+/g, " ").trim();
      if (!text) {
        throw new DocumentExtractError(
          "no_text",
          `${filename}: no extractable text found (it may be scanned or image-only). Upload a text-readable PDF or paste the job description.`,
        );
      }
      if (text.length < 80 && parsed.numpages > 0) {
        warnings.push(
          `${filename}: very little text was extracted from the PDF; review for completeness.`,
        );
      }
      return { text: parsed.text.trim(), warnings };
    }
    case ".xlsx":
    case ".xls":
      return { text: extractSpreadsheetText(buffer, filename), warnings };
    case ".csv":
      return { text: extractCsvText(buffer, filename), warnings };
    default:
      throw new DocumentExtractError(
        "unsupported",
        `${filename}: unsupported file type.`,
      );
  }
}

export async function extractTextFromUploadBuffer(
  buffer: Buffer,
  options: ExtractBufferOptions,
): Promise<DocumentExtractionResult> {
  const filename = path.basename(options.filename.trim() || "upload");
  const ext = jdExtensionFromFilename(filename);

  if (!isAllowedJdExtension(ext)) {
    throw new DocumentExtractError(
      "unsupported",
      `${filename}: unsupported file type. Allowed: PDF, DOCX, DOC, TXT, XLSX, XLS, CSV.`,
    );
  }

  if (buffer.length === 0) {
    throw new DocumentExtractError("empty", `${filename}: file is empty.`);
  }

  const maxChars = options.maxChars ?? 80_000;
  const { text: rawText, warnings } = await extractByExtension(
    buffer,
    ext,
    filename,
  );
  const { text, trimmed } = truncateText(rawText, maxChars);
  if (trimmed) {
    warnings.push(`${filename}: content was truncated to ${maxChars} characters.`);
  }

  return {
    filename,
    extension: ext,
    text,
    warnings,
  };
}

export type CombinedJdSources = {
  combinedText: string;
  sourceDocuments: Array<{
    filename: string;
    extension: string;
    charCount: number;
    warnings: string[];
  }>;
  warnings: string[];
};

export function combineJdSources(parts: {
  pastedText?: string;
  documents: DocumentExtractionResult[];
  maxCombinedChars: number;
}): CombinedJdSources {
  const warnings: string[] = [];
  const sections: string[] = [];
  const sourceDocuments: CombinedJdSources["sourceDocuments"] = [];

  for (const doc of parts.documents) {
    sourceDocuments.push({
      filename: doc.filename,
      extension: doc.extension,
      charCount: doc.text.length,
      warnings: doc.warnings,
    });
    warnings.push(...doc.warnings);
    sections.push(
      [
        `--- Document: ${doc.filename} ---`,
        doc.text,
        `--- End document: ${doc.filename} ---`,
      ].join("\n"),
    );
  }

  const pasted = parts.pastedText?.trim() ?? "";
  if (pasted) {
    sections.push(["--- Pasted job description ---", pasted, "--- End pasted text ---"].join("\n"));
  }

  if (sections.length === 0) {
    throw new DocumentExtractError(
      "empty",
      "Provide a job description by pasting text or uploading a document.",
    );
  }

  let combinedText = sections.join("\n\n");
  if (combinedText.length > parts.maxCombinedChars) {
    combinedText = `${combinedText.slice(0, parts.maxCombinedChars)}\n\n[Combined input truncated for processing.]`;
    warnings.push(
      `Combined job description was truncated to ${parts.maxCombinedChars} characters.`,
    );
  }

  return { combinedText, sourceDocuments, warnings };
}