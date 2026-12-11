import { access } from "node:fs/promises";
import path from "node:path";
import type { KnowledgeDocument } from "./document";
import { extractDocxTextFromBuffer } from "./extract-document-text";
import { documentsFromMarkdown } from "./markdown-sections";
import { logIngestedDocuments } from "./format-ingested";
import { readFile } from "node:fs/promises";

export class KnowledgeLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "KnowledgeLoadError";
  }
}

export type LoadDocxOptions = {
  log?: boolean;
};

export async function loadDocx(
  filePath: string,
  options: LoadDocxOptions = {},
): Promise<KnowledgeDocument[]> {
  if (typeof window !== "undefined") {
    throw new KnowledgeLoadError("The DOCX loader can only run on the server.");
  }

  const resolved = path.resolve(filePath);

  try {
    await access(resolved);
  } catch {
    throw new KnowledgeLoadError("DOCX file was not found.");
  }

  let markdown: string;
  try {
    const buffer = await readFile(resolved);
    markdown = await extractDocxTextFromBuffer(buffer);
  } catch {
    throw new KnowledgeLoadError("DOCX text could not be extracted.");
  }

  const sourceId = path.basename(resolved, path.extname(resolved));
  const documents = documentsFromMarkdown(markdown, sourceId);

  if (documents.length === 0) {
    throw new KnowledgeLoadError("DOCX extraction produced no text.");
  }

  if (options.log !== false) {
    logIngestedDocuments(documents);
  }

  return documents;
}
