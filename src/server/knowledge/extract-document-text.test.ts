import assert from "node:assert/strict";
import test from "node:test";
import * as XLSX from "xlsx";
import {
  combineJdSources,
  extractTextFromUploadBuffer,
} from "./extract-document-text";

test("extractTextFromUploadBuffer reads plain text and CSV structure", async () => {
  const txt = await extractTextFromUploadBuffer(
    Buffer.from("Senior Frontend Engineer\nReact and TypeScript", "utf8"),
    { filename: "role.txt" },
  );
  assert.match(txt.text, /Senior Frontend Engineer/);

  const csv = "Requirement,Priority,Experience\nReact.js,Required,3+ years\n";
  const csvResult = await extractTextFromUploadBuffer(Buffer.from(csv, "utf8"), {
    filename: "reqs.csv",
  });
  assert.match(csvResult.text, /React\.js/);
  assert.match(csvResult.text, /Priority/);
});

test("extractTextFromUploadBuffer preserves worksheet names in Excel", async () => {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([
    ["Requirement", "Priority", "Experience"],
    ["React.js", "Required", "3+ years"],
    ["TypeScript", "Required", "2+ years"],
  ]);
  XLSX.utils.book_append_sheet(workbook, sheet, "Frontend Requirements");
  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;

  const result = await extractTextFromUploadBuffer(buffer, {
    filename: "syfe-reqs.xlsx",
  });
  assert.match(result.text, /Worksheet: Frontend Requirements/);
  assert.match(result.text, /React\.js/);
  assert.match(result.text, /TypeScript/);
});

test("combineJdSources merges pasted text and documents with separators", () => {
  const combined = combineJdSources({
    pastedText: "Additional notes about monorepos.",
    documents: [
      {
        filename: "jd.txt",
        extension: ".txt",
        text: "React role at Syfe",
        warnings: [],
      },
    ],
    maxCombinedChars: 10_000,
  });
  assert.match(combined.combinedText, /Document: jd\.txt/);
  assert.match(combined.combinedText, /Pasted job description/);
  assert.match(combined.combinedText, /monorepos/);
});

test("unsupported extension is rejected", async () => {
  await assert.rejects(
    () =>
      extractTextFromUploadBuffer(Buffer.from("data"), {
        filename: "notes.pptx",
      }),
    /unsupported/i,
  );
});