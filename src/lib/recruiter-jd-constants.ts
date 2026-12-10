/** Shared recruiter JD upload limits (safe for client + server). */
export const JD_MAX_FILES = 5;
export const JD_MAX_FILE_BYTES = 5 * 1024 * 1024;
export const JD_MAX_PASTE_CHARS = 80_000;
export const JD_MAX_COMBINED_EXTRACT_CHARS = 120_000;

export const JD_ALLOWED_EXTENSIONS = [
  ".pdf",
  ".docx",
  ".doc",
  ".txt",
  ".xlsx",
  ".xls",
  ".csv",
] as const;

export type JdAllowedExtension = (typeof JD_ALLOWED_EXTENSIONS)[number];

const EXTENSION_SET = new Set<string>(JD_ALLOWED_EXTENSIONS);

export const JD_EXTENSION_MIME_HINTS: Record<JdAllowedExtension, string[]> = {
  ".pdf": ["application/pdf"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  ".doc": ["application/msword"],
  ".txt": ["text/plain"],
  ".xlsx": [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ],
  ".xls": ["application/vnd.ms-excel"],
  ".csv": ["text/csv", "application/csv", "text/plain"],
};

export function jdExtensionFromFilename(filename: string): string {
  const dot = filename.lastIndexOf(".");
  if (dot === -1) return "";
  return filename.slice(dot).toLowerCase();
}

export function isAllowedJdExtension(ext: string): ext is JdAllowedExtension {
  return EXTENSION_SET.has(ext);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}