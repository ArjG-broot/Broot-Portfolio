"use client";

import { useMemo, useState } from "react";
import {
  LuChevronDown,
  LuCircleHelp,
  LuSparkles,
} from "react-icons/lu";
import type { FitCheckReportData, FitCheckRow } from "./fit-check-types";

type FilterId = "all" | "verified" | "partial" | "related" | "notMet" | "notInNotes";

const FILTERS: { id: FilterId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "verified", label: "Verified" },
  { id: "partial", label: "Partial" },
  { id: "related", label: "Related" },
  { id: "notMet", label: "Not met" },
  { id: "notInNotes", label: "Not in profile" },
];

function statusLabel(row: FitCheckRow): { label: string; className: string } {
  if (row.status === "match") {
    return { label: "Verified match", className: "bg-emerald-500/15 text-emerald-400" };
  }
  if (row.status === "partial") {
    return { label: "Partial match", className: "bg-amber-500/15 text-amber-300" };
  }
  if (row.status === "transferable") {
    return {
      label: "Related experience",
      className: "bg-sky-500/15 text-sky-300",
    };
  }
  if (row.reason === "not_in_notes") {
    return { label: "Not in profile", className: "bg-zinc-500/20 text-zinc-400" };
  }
  return { label: "Not met", className: "bg-zinc-500/20 text-zinc-300" };
}

function verdictCopy(score: number, role: string): string {
  if (score >= 70) {
    return role ? `Strong overlap with ${role}` : "Strong overlap";
  }
  if (score >= 40) {
    return role ? `Partial overlap with ${role}` : "Partial overlap";
  }
  return role
    ? `${role} looks above his current level`
    : "Limited overlap with this posting";
}

function RequirementCard({
  row,
  open,
  onToggle,
}: {
  row: FitCheckRow;
  open: boolean;
  onToggle: () => void;
}) {
  const badge = statusLabel(row);
  const panelId = `fit-req-${row.id}`;
  return (
    <article className="rounded-xl border border-zinc-700/70 bg-zinc-800/80">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex w-full cursor-pointer items-start justify-between gap-3 p-4 text-left"
      >
        <div className="min-w-0">
          <p className="text-base font-bold text-zinc-100">{row.text}</p>
          <span
            className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${badge.className}`}
          >
            {badge.label}
          </span>
          {row.priority === "preferred" ? (
            <span className="ml-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Nice-to-have
            </span>
          ) : null}
        </div>
        <LuChevronDown
          className={`mt-1 size-4 shrink-0 text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open ? (
        <div id={panelId} className="border-t border-zinc-700/50 px-4 pb-4 pt-3">
          <p className="text-sm leading-relaxed text-zinc-300">{row.note}</p>
          {row.evidence.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {row.evidence.map((item) => (
                <li
                  key={`${item.source}-${item.fact}`}
                  className="rounded-full bg-white/[0.06] px-2.5 py-1 font-mono text-[11px] text-zinc-300"
                >
                  <span className="font-semibold text-zinc-100">{item.source}</span>
                  <span className="text-zinc-500"> · </span>
                  {item.fact}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export function FitCheckReport({ report }: { report: FitCheckReportData }) {
  const [filter, setFilter] = useState<FilterId>("all");
  const [openIds, setOpenIds] = useState<Set<number>>(() => new Set());

  const cardRows = useMemo(
    () => [
      ...report.verified,
      ...report.partial,
      ...report.related,
      ...report.notMet,
    ],
    [report],
  );

  const visibleCards = cardRows.filter((row) => {
    if (filter === "all") return true;
    if (filter === "verified") return row.status === "match";
    if (filter === "partial") return row.status === "partial";
    if (filter === "related") return row.status === "transferable";
    if (filter === "notMet") return row.status === "gap" && row.reason === "not_met";
    return false;
  });

  const showNotInNotes =
    report.notInNotes.length > 0 &&
    (filter === "all" || filter === "notInNotes");

  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - report.score / 100);

  function toggle(id: number) {
    setOpenIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function setAll(open: boolean) {
    setOpenIds(open ? new Set(visibleCards.map((row) => row.id)) : new Set());
  }

  return (
    <div className="space-y-3 pl-9.5 pt-2">
      <section className="rounded-xl border border-zinc-700/70 bg-zinc-800/80 p-4">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-zinc-400">
          Overall Assessment (Est.)
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-6">
          <div
            className="relative flex size-20 shrink-0 items-center justify-center"
            aria-label={`Fit score ${report.score} percent`}
          >
            <svg className="size-20 -rotate-90" viewBox="0 0 80 80" aria-hidden>
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                className="text-zinc-700"
              />
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className={
                  report.score >= 70
                    ? "text-emerald-400"
                    : report.score >= 40
                      ? "text-amber-400"
                      : "text-zinc-400"
                }
              />
            </svg>
            <span className="absolute font-mono text-base font-bold text-zinc-100">
              {report.score}%
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-base font-semibold text-zinc-100">
              {verdictCopy(report.score, report.role)}
            </p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-zinc-300">
              <span>
                <span className="font-bold text-emerald-400">
                  {report.verified.length}
                </span>{" "}
                Verified
              </span>
              <span>
                <span className="font-bold text-amber-300">
                  {report.partial.length}
                </span>{" "}
                Partial
              </span>
              <span>
                <span className="font-bold text-sky-300">
                  {report.related.length}
                </span>{" "}
                Related
              </span>
              <span>
                <span className="font-bold text-zinc-400">
                  {report.notMet.length + report.notInNotes.length}
                </span>{" "}
                Gaps
              </span>
            </div>
          </div>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-zinc-300">
          {report.summary}
        </p>
        <p className="mt-2 text-xs text-zinc-500">
          Estimated from evaluated items · Not a hiring probability
        </p>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Filter requirements"
          className="flex flex-wrap gap-1.5"
        >
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${
                filter === item.id
                  ? "bg-red-700 text-white"
                  : "bg-zinc-800 text-zinc-400 hover:text-zinc-100"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setAll(true)}
            className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400 hover:text-zinc-100"
          >
            Expand all
          </button>
          <button
            type="button"
            onClick={() => setAll(false)}
            className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400 hover:text-zinc-100"
          >
            Collapse all
          </button>
        </div>
      </div>

      {filter !== "notInNotes" ? (
        <div className="grid grid-cols-1 gap-2.5">
          {visibleCards.map((row) => (
            <RequirementCard
              key={row.id}
              row={row}
              open={openIds.has(row.id)}
              onToggle={() => toggle(row.id)}
            />
          ))}
        </div>
      ) : null}

      {showNotInNotes ? (
        <section className="rounded-xl border border-zinc-700/70 bg-zinc-800/80 p-4">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-zinc-400">
            Not in profile
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-300">
            {report.notInNotes.map((row) => (
              <li key={row.id}>{row.text}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {report.extraStrengths.length > 0 ? (
        <section className="rounded-xl border border-zinc-700/70 bg-zinc-800/80 p-4">
          <p className="flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-zinc-400">
            <LuSparkles className="size-3.5" aria-hidden />
            Extra strengths
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-300">
            {report.extraStrengths.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {report.clarifications.length > 0 ? (
        <section className="rounded-xl border border-zinc-700/70 bg-zinc-800/80 p-4">
          <p className="flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-zinc-400">
            <LuCircleHelp className="size-3.5" aria-hidden />
            Clarifications
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-300">
            {report.clarifications.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

