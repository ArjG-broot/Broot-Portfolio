"use client";

import { useId, useState } from "react";
import {
  LuClipboardCheck,
  LuPlus,
  LuSparkles,
  LuTrash2,
} from "react-icons/lu";
import { parseRequirements } from "@/server/chat/parse-requirements";
import type {
  FitCheckRequestBody,
  FitPriority,
} from "./fit-check-types";

const QUICK_ADDS = [
  "React",
  "TypeScript",
  "Next.js",
  "Node.js",
  "REST APIs",
  "AWS",
  "Docker",
] as const;

const LEVELS = ["Junior", "Mid", "Senior"] as const;

type DraftRow = {
  key: string;
  text: string;
  priority: FitPriority;
};

function newKey(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function FitCheckForm({
  loading,
  onSubmit,
}: {
  loading: boolean;
  onSubmit: (body: FitCheckRequestBody) => void;
}) {
  const pasteId = useId();
  const roleId = useId();
  const levelId = useId();
  const [role, setRole] = useState("");
  const [level, setLevel] = useState("");
  const [paste, setPaste] = useState("");
  const [rows, setRows] = useState<DraftRow[]>([
    { key: newKey(), text: "", priority: "required" },
  ]);

  function addRow(text = "", priority: FitPriority = "required") {
    setRows((current) => [...current, { key: newKey(), text, priority }]);
  }

  function updateRow(key: string, patch: Partial<DraftRow>) {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function removeRow(key: string) {
    setRows((current) =>
      current.length === 1
        ? current
        : current.filter((row) => row.key !== key),
    );
  }

  function splitPaste() {
    const parsed = parseRequirements(paste);
    if (parsed.role && !role) setRole(parsed.role);
    if (parsed.reqs.length === 0) return;
    setRows(
      parsed.reqs.map((req) => ({
        key: newKey(),
        text: req.text,
        priority: req.priority,
      })),
    );
  }

  function quickAdd(label: string) {
    setRows((current) => {
      if (
        current.some((row) => row.text.toLowerCase() === label.toLowerCase())
      ) {
        return current;
      }
      const empty = current.find((row) => row.text.trim().length === 0);
      if (empty) {
        return current.map((row) =>
          row.key === empty.key ? { ...row, text: label } : row,
        );
      }
      return [...current, { key: newKey(), text: label, priority: "required" }];
    });
  }

  function handleSubmit() {
    const reqs = rows
      .map((row) => ({
        text: row.text.trim(),
        priority: row.priority,
        group: "General" as const,
      }))
      .filter((row) => row.text.length > 0);
    if (reqs.length === 0 && paste.trim().length === 0) return;
    onSubmit({
      requirements: paste.trim() || reqs.map((row) => `- ${row.text}`).join("\n"),
      role: role.trim(),
      level,
      reqs,
    });
  }

  const canSubmit =
    !loading &&
    (rows.some((row) => row.text.trim().length > 0) || paste.trim().length > 0);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <div className="rounded-2xl border border-white/10 bg-zinc-900/75 p-4 text-left sm:p-5">
        <div className="flex items-center gap-2">
          <LuClipboardCheck className="size-4 text-red-400" aria-hidden />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-200">
            Recruiter / HR Fit Check
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
          Score a role against Arjit&apos;s profile. Paste a job description or
          add requirements one by one.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor={roleId}
              className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500"
            >
              Role title
            </label>
            <input
              id={roleId}
              value={role}
              onChange={(event) => setRole(event.currentTarget.value)}
              placeholder="Senior Frontend Engineer"
              className="mt-1 w-full rounded-xl border border-white/10 bg-zinc-950/80 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-red-600/70"
            />
          </div>
          <div>
            <label
              htmlFor={levelId}
              className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500"
            >
              Level
            </label>
            <select
              id={levelId}
              value={level}
              onChange={(event) => setLevel(event.currentTarget.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-zinc-950/80 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-red-600/70"
            >
              <option value="">Not specified</option>
              {LEVELS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p
          id={pasteId}
          className="mt-4 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500"
        >
          Paste a job description
        </p>
        <textarea
          aria-labelledby={pasteId}
          value={paste}
          onChange={(event) => setPaste(event.currentTarget.value)}
          rows={4}
          placeholder="Senior Frontend Engineer — 4+ years experience. Mandatory: React, TypeScript..."
          className="mt-1 w-full resize-none rounded-xl border border-white/10 bg-zinc-950/80 p-3 text-xs text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-red-600/70"
        />
        <button
          type="button"
          onClick={splitPaste}
          disabled={paste.trim().length === 0}
          className="mt-2 inline-flex cursor-pointer items-center rounded-lg border border-zinc-700/60 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-300 hover:border-red-700/70 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          Split into rows
        </button>

        <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Quick add skills">
          {QUICK_ADDS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => quickAdd(chip)}
              className="cursor-pointer rounded-full border border-zinc-700/60 bg-zinc-950/50 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-300 hover:border-red-700/70 hover:text-white"
            >
              {chip}
            </button>
          ))}
        </div>

        <ul className="mt-4 space-y-2">
          {rows.map((row, index) => (
            <li key={row.key} className="flex items-start gap-2">
              <label className="sr-only" htmlFor={`fit-row-${row.key}`}>
                Requirement {index + 1}
              </label>
              <input
                id={`fit-row-${row.key}`}
                value={row.text}
                onChange={(event) =>
                  updateRow(row.key, { text: event.currentTarget.value })
                }
                placeholder="Requirement"
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-zinc-950/80 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-red-600/70"
              />
              <select
                aria-label={`Priority for requirement ${index + 1}`}
                value={row.priority}
                onChange={(event) =>
                  updateRow(row.key, {
                    priority: event.currentTarget.value as FitPriority,
                  })
                }
                className="w-[7.5rem] shrink-0 rounded-xl border border-white/10 bg-zinc-950/80 px-2 py-2 text-xs text-zinc-200 outline-none focus:border-red-600/70"
              >
                <option value="required">Must-have</option>
                <option value="preferred">Nice-to-have</option>
              </select>
              <button
                type="button"
                aria-label={`Remove requirement ${index + 1}`}
                onClick={() => removeRow(row.key)}
                className="mt-1 cursor-pointer text-zinc-500 hover:text-red-400"
              >
                <LuTrash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => addRow()}
            className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400 hover:text-zinc-100"
          >
            <LuPlus className="size-3.5" aria-hidden />
            Add requirement
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={handleSubmit}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
          >
            <LuSparkles className="size-3.5" aria-hidden />
            Verify Fit
          </button>
        </div>
      </div>
    </div>
  );
}
