"use client";

import {
  useCallback,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
} from "react";
import {
  LuFileText,
  LuRotateCcw,
  LuTrash2,
  LuUpload,
} from "react-icons/lu";
import { SlantFace } from "./hero_action";
import {
  formatBytes,
  isAllowedJdExtension,
  JD_ALLOWED_EXTENSIONS,
  JD_MAX_FILE_BYTES,
  JD_MAX_FILES,
  JD_MAX_PASTE_CHARS,
  jdExtensionFromFilename,
} from "@/lib/recruiter-jd-constants";

export type JdPendingFile = {
  key: string;
  file: File;
};

function newFileKey(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function validateClientFile(file: File): string | null {
  const ext = jdExtensionFromFilename(file.name);
  if (!isAllowedJdExtension(ext)) {
    return `${file.name}: unsupported type. Allowed: ${JD_ALLOWED_EXTENSIONS.join(", ")}`;
  }
  if (file.size > JD_MAX_FILE_BYTES) {
    return `${file.name}: exceeds ${formatBytes(JD_MAX_FILE_BYTES)} limit.`;
  }
  if (file.size === 0) {
    return `${file.name}: file is empty.`;
  }
  return null;
}

export function RecruiterJdInput({
  loading,
  hasError = false,
  onRetry,
  onError,
  onSubmit,
}: {
  loading: boolean;
  hasError?: boolean;
  onRetry?: () => void;
  onError?: (message: string | null) => void;
  onSubmit: (payload: { pastedText: string; files: File[] }) => void;
}) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pastedText, setPastedText] = useState("");
  const [pendingFiles, setPendingFiles] = useState<JdPendingFile[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const addFiles = useCallback(
    (list: FileList | File[]) => {
      const incoming = Array.from(list);
      onError?.(null);
      setPendingFiles((current) => {
        const next = [...current];
        for (const file of incoming) {
          if (next.length >= JD_MAX_FILES) {
            onError?.(`You can upload at most ${JD_MAX_FILES} files.`);
            break;
          }
          const validation = validateClientFile(file);
          if (validation) {
            onError?.(validation);
            continue;
          }
          if (
            next.some(
              (entry) =>
                entry.file.name === file.name && entry.file.size === file.size,
            )
          ) {
            continue;
          }
          next.push({ key: newFileKey(), file });
        }
        return next;
      });
    },
    [onError],
  );

  function removeFile(key: string) {
    setPendingFiles((current) => current.filter((entry) => entry.key !== key));
  }

  const canSubmit =
    !loading &&
    (pastedText.trim().length > 0 || pendingFiles.length > 0);

  return (
    <div className="flex w-full flex-1 flex-col justify-between">
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center text-left">
        <div className="text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-zinc-100">
            Let&apos;s understand the role
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-zinc-400">
            Paste a job description or upload the document containing the
            requirements.
          </p>
        </div>

        <p
          id={`${inputId}-paste-label`}
          className="mt-6 font-mono text-xs font-bold uppercase tracking-[0.14em] text-zinc-400"
        >
          Job description
        </p>
        <textarea
          aria-labelledby={`${inputId}-paste-label`}
          value={pastedText}
          disabled={loading}
          maxLength={JD_MAX_PASTE_CHARS}
          onChange={(event) => setPastedText(event.currentTarget.value)}
          rows={7}
          placeholder="Paste the full job description here..."
          spellCheck={false}
          className="mt-2 w-full resize-none rounded-2xl border border-zinc-700/30 bg-zinc-950/30 p-3.5 text-base leading-relaxed text-zinc-100 placeholder:text-zinc-500 outline-none transition-colors focus:border-red-700/70 disabled:opacity-60"
        />

        <div className="mt-4">
          <input
            ref={fileInputRef}
            id={`${inputId}-file`}
            type="file"
            multiple
            accept={JD_ALLOWED_EXTENSIONS.join(",")}
            className="sr-only"
            disabled={loading}
            onChange={(event) => {
              if (event.currentTarget.files) {
                addFiles(event.currentTarget.files);
                event.currentTarget.value = "";
              }
            }}
          />
          <DropZone
            role="button"
            tabIndex={loading ? -1 : 0}
            aria-label="Upload job description files"
            aria-disabled={loading}
            onClick={() => {
              if (!loading) fileInputRef.current?.click();
            }}
            onKeyDown={(event) => {
              if (!loading && (event.key === "Enter" || event.key === " ")) {
                event.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragEnter={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              setDragOver(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              if (event.dataTransfer.files?.length) {
                addFiles(event.dataTransfer.files);
              }
            }}
            className={`group flex min-h-48 items-center justify-center rounded-2xl border border-dashed px-4 py-5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
              loading ? "cursor-not-allowed opacity-60" : "cursor-pointer"
            } ${
              dragOver
                ? "border-red-500/70 bg-red-950/20"
                : "border-zinc-700/50 hover:border-zinc-500/70"
            }`}
          >
            <div className="flex flex-col items-center gap-2 text-center ">
              <LuUpload className="size-8 text-red-400/90" aria-hidden />
              <p className="text-base text-zinc-300">
                Drag files here or{" "}
                <span className="font-semibold text-red-400 underline-offset-2 group-hover:underline">
                  browse
                </span>
              </p>
              <p className="font-mono text-xs text-zinc-500">
                PDF · DOCX · TXT · XLSX · CSV · up to {formatBytes(JD_MAX_FILE_BYTES)} each
              </p>
            </div>
          </DropZone>

          {pendingFiles.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {pendingFiles.map((entry) => {
                const ext = jdExtensionFromFilename(entry.file.name);
                return (
                  <li
                    key={entry.key}
                    className="flex items-center gap-2 rounded-lg border border-white/8 bg-zinc-950/60 px-2.5 py-2"
                  >
                    <LuFileText className="size-4 shrink-0 text-zinc-400" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs text-zinc-200">{entry.file.name}</p>
                      <p className="font-mono text-[10px] text-zinc-500">
                        {ext || "file"} · {formatBytes(entry.file.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={loading}
                      aria-label={`Remove ${entry.file.name}`}
                      onClick={() => removeFile(entry.key)}
                      className="cursor-pointer text-zinc-500 hover:text-red-400 disabled:opacity-40"
                    >
                      <LuTrash2 className="size-4" aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          {hasError ? (
            <button
              type="button"
              disabled={loading}
              aria-label="Retry JD analysis"
              title="Retry"
              onClick={() => {
                if (onRetry) {
                  onRetry();
                } else if (canSubmit) {
                  onError?.(null);
                  onSubmit({
                    pastedText: pastedText.trim(),
                    files: pendingFiles.map((entry) => entry.file),
                  });
                }
              }}
              className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-200 transition-colors hover:border-amber-400 hover:bg-amber-500/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <LuRotateCcw className="size-4" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => {
              onError?.(null);
              onSubmit({
                pastedText: pastedText.trim(),
                files: pendingFiles.map((entry) => entry.file),
              });
            }}
            className="group shrink-0 cursor-pointer transition-[filter] duration-200 hover:drop-shadow-[0_0_14px_rgb(220_38_38_/_0.65)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-400 disabled:cursor-not-allowed disabled:hover:drop-shadow-none"
          >
            <SlantFace
              side="right"
              size="compact"
              label={loading ? "Analyzing…" : "Start analysis"}
              bgClass={canSubmit ? "bg-red-800" : "bg-red-800/40"}
              textClass={canSubmit ? "text-white" : "text-zinc-400"}
            />
          </button>
        </div>
      </div>
    </div>
  );
}

function DropZone({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={className} {...rest}>
      {children}
    </div>
  );
}