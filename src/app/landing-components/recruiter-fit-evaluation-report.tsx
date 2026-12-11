"use client";

import { Fragment, useMemo, useState, type ReactNode } from "react";
import {
  LuArrowLeftRight,
  LuCheck,
  LuChevronDown,
  LuCircleAlert,
  LuMinus,
  LuRotateCw,
  LuX,
} from "react-icons/lu";
import { SlantFace } from "./hero_action";
import {
  buildDisplayRankedGroups,
  computeFitMeter,
  priorityLabel,
  verdictLabel,
  type FitEvaluationRow,
  type FitVerdict,
} from "@/lib/recruiter-fit-evaluation-view";
import type { JdExtractEditableState } from "./recruiter-jd-types";
import type {
  FitEvaluationResponse,
  FitSummaryHighlight,
  FitVerdictLevel,
} from "@/server/recruiter/fit-evaluation-schema";

type FilterKey = "all" | "gap" | "not_established" | "demonstrated";

function VerdictBadge({ verdict }: { verdict: FitVerdictLevel }) {
  const styles: Record<FitVerdictLevel, { label: string; cls: string }> = {
    strong: {
      label: "Strong fit",
      cls: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
    },
    good: {
      label: "Good fit",
      cls: "border-emerald-500/30 bg-emerald-500/12 text-emerald-300",
    },
    partial: {
      label: "Partial fit",
      cls: "border-amber-500/35 bg-amber-500/15 text-amber-200",
    },
    weak: {
      label: "Weak fit",
      cls: "border-red-500/35 bg-red-500/15 text-red-200",
    },
  };
  const { label, cls } = styles[verdict];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider ${cls}`}
    >
      {label}
    </span>
  );
}

function renderHighlightedSummary(
  summary: string,
  highlights?: FitSummaryHighlight[],
): ReactNode {
  if (!highlights || highlights.length === 0) {
    return summary;
  }

  const ranges: {
    start: number;
    end: number;
    kind: FitSummaryHighlight["kind"];
  }[] = [];

  for (const h of highlights) {
    if (!h.text) continue;
    const idx = summary.indexOf(h.text);
    if (idx === -1) continue;
    const end = idx + h.text.length;
    const overlaps = ranges.some((r) => idx < r.end && end > r.start);
    if (!overlaps) {
      ranges.push({ start: idx, end, kind: h.kind });
    }
  }

  if (ranges.length === 0) {
    return summary;
  }

  ranges.sort((a, b) => a.start - b.start);

  const nodes: ReactNode[] = [];
  let cursor = 0;

  ranges.forEach((range, i) => {
    if (range.start > cursor) {
      nodes.push(
        <Fragment key={`t-${i}`}>
          {summary.slice(cursor, range.start)}
        </Fragment>,
      );
    }
    const slice = summary.slice(range.start, range.end);
    const isStrength = range.kind === "strength";
    nodes.push(
      <span
        key={`h-${i}`}
        style={{
          backgroundColor: isStrength
            ? "rgba(62,207,130,0.16)"
            : "rgba(255,185,60,0.26)",
          boxDecorationBreak: "clone",
          WebkitBoxDecorationBreak: "clone",
        }}
        className={`rounded px-1.5 py-0.5 font-medium ${
          isStrength ? "text-emerald-200" : "text-amber-200"
        }`}
      >
        {slice}
      </span>,
    );
    cursor = range.end;
  });

  if (cursor < summary.length) {
    nodes.push(<Fragment key="tail">{summary.slice(cursor)}</Fragment>);
  }

  return nodes;
}

function StatusCircleIcon({ status }: { status: FitVerdict }) {
  switch (status) {
    case "demonstrated":
      return (
        <span
          role="img"
          aria-label="Match"
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white"
        >
          <LuCheck className="size-3.5" strokeWidth={2.75} aria-hidden />
        </span>
      );
    case "transferable":
      return (
        <span
          role="img"
          aria-label="Partial match"
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-cyan-500 text-white"
        >
          <LuArrowLeftRight className="size-3" strokeWidth={2.5} aria-hidden />
        </span>
      );
    case "not_established":
      return (
        <span
          role="img"
          aria-label="Not shown"
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-amber-500 text-zinc-950"
        >
          <LuMinus className="size-3.5" strokeWidth={2.75} aria-hidden />
        </span>
      );
    case "gap":
      return (
        <span
          role="img"
          aria-label="Gap"
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-red-500 text-white"
        >
          <LuX className="size-3.5" strokeWidth={2.75} aria-hidden />
        </span>
      );
  }
}

function verdictBadgeClass(status: FitVerdict): string {
  switch (status) {
    case "demonstrated":
      return "text-emerald-300";
    case "transferable":
      return "text-cyan-300";
    case "not_established":
      return "text-amber-300";
    case "gap":
      return "text-red-300";
  }
}

function importanceBadgeLabel(row: FitEvaluationRow): string {
  if (
    row.requirement.priority === "required" &&
    row.requirement.importance === "high"
  ) {
    return "Must-have";
  }
  return priorityLabel(row.requirement.priority);
}

function priorityPillClass(row: FitEvaluationRow): string {
  if (
    row.requirement.priority === "required" &&
    row.requirement.importance === "high"
  ) {
    return "bg-red-900/80 text-white";
  }
  if (row.requirement.priority === "required") {
    return "bg-cyan-900/70 text-white";
  }
  return "bg-yellow-900/40 text-yellow-100";
}

function RequirementAssessmentRow({ row }: { row: FitEvaluationRow }) {
  const { requirement, evaluation } = row;
  const status = evaluation?.status;
  const [detailsOpen, setDetailsOpen] = useState(false);

  const reasoning = evaluation?.reasoning ?? evaluation?.explanation ?? "";
  const evidence = evaluation?.evidence ?? [];
  const hasOriginalDesc =
    requirement.originalText.trim().length > 0 &&
    requirement.originalText.trim() !== requirement.name.trim();
  const hasExpandable = evidence.length > 0 || hasOriginalDesc;

  const rowHighlightClass =
    status === "gap"
      ? "border-l-[4px] border-l-red-500 bg-red-400/5"
      : status === "not_established"
        ? "border-l-[4px] border-l-amber-500 bg-amber-700/10"
        : status === "transferable"
          ? "border-l-[4px] border-l-cyan-500 bg-cyan-500/10"
          : "border-l-[4px] border-l-green-500 bg-green-200/5";

  return (
    <article
      className={`rounded-xl bg-zinc-800/80 shadow-[0_16px_40px_-12px_rgb(0_0_0_/_0.4),inset_0_1px_0_1px_rgb(255_255_255_/_0.08)] my-2 p-4  ${rowHighlightClass}`}
    >
      <div className="flex items-start gap-3">


        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h4 className="text-lg font-semibold text-zinc-100 ">
                {requirement.name}
              </h4>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase tracking-wider ${priorityPillClass(row)}`}
              >
                {importanceBadgeLabel(row)}
              </span>
            </div>

            {status ? (
              <span
                className={`shrink-0 font-mono text-[10px] font-bold uppercase tracking-wider ${verdictBadgeClass(status)}`}
              >
                {verdictLabel(status)}
              </span>
            ) : null}
          </div>

          {evaluation ? (
            <>
              <p className="mt-1 text-base max-w-xl leading-relaxed text-zinc-300">
                {reasoning}
              </p>

              {(status === "gap" || status === "not_established") &&
              evaluation.bridge ? (
                <p className="mt-1 text-sm leading-relaxed text-amber-200">
                  How he closes it: {evaluation.bridge}
                </p>
              ) : null}
            </>
          ) : (
            <p className="mt-1 text-sm text-zinc-400">
              No evaluation was returned for this requirement.
            </p>
          )}

          {hasExpandable ? (
            <div className="mt-6">
              <button
                type="button"
                aria-expanded={detailsOpen}
                onClick={() => setDetailsOpen((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1 font-mono text-base font-semibold text-zinc-200 transition-colors hover:text-zinc-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400"
              >
                <span>
                  {evidence.length > 0
                    ? `Evidence (${evidence.length})`
                    : "Details"}
                </span>
                <LuChevronDown
                  className={`size-3.5 transition-transform duration-150 ${
                    detailsOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden
                />
              </button>

              {detailsOpen ? (
                <div className="mt-2 space-y-2 border-l border-white/10 pl-3 text-base text-zinc-300">
                  {hasOriginalDesc ? (
                    <p className="leading-relaxed text-zinc-400">
                      {requirement.originalText}
                    </p>
                  ) : null}
                  {evidence.length > 0 ? (
                    <ul className="space-y-1">
                      {evidence.map((item) => (
                        <li key={item} className="flex gap-2">
                          <span aria-hidden className="text-zinc-500">
                            ·
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
                <div className="mt-0.5">
          {status ? (
            <StatusCircleIcon status={status} />
          ) : (
            <LuCircleAlert
              className="size-5 shrink-0 text-zinc-400"
              aria-label="Not evaluated"
            />
          )}
        </div>
      </div>
    </article>
  );
}

export function RecruiterFitEvaluationReport({
  extraction,
  evaluation,
  embedded = false,
  onRetry,
  error,
  retrying,
}: {
  extraction: JdExtractEditableState;
  evaluation: FitEvaluationResponse;
  embedded?: boolean;
  onRetry?: () => void;
  error?: string | null;
  retrying?: boolean;
}) {
  const { job } = extraction;
  const [filter, setFilter] = useState<FilterKey>("all");
  const [baselineOpen, setBaselineOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    must_haves: true,
    other_required: true,
    preferred: true,
  });

  const meter = useMemo(
    () => computeFitMeter(extraction, evaluation),
    [extraction, evaluation],
  );

  const { groups, hasDisplayRanks } = useMemo(
    () =>
      buildDisplayRankedGroups(extraction.requirements, evaluation.evaluations),
    [extraction.requirements, evaluation.evaluations],
  );

  const areas =
    evaluation.overview.strongestAreas &&
    evaluation.overview.strongestAreas.length > 0
      ? evaluation.overview.strongestAreas
      : evaluation.overview.keyStrengths.map((s) => s.title);

  const criticalGaps = evaluation.overview.criticalGaps ?? [];
  const keyStrengths = evaluation.overview.keyStrengths.slice(0, 3);

  const filterChips: { key: FilterKey; label: string; count: number }[] = [
    { key: "all", label: "All", count: meter.totalCount },
    { key: "gap", label: "Gaps", count: meter.counts.gap },
    {
      key: "not_established",
      label: "Not shown",
      count: meter.counts.not_established,
    },
    {
      key: "demonstrated",
      label: "Match",
      count: meter.counts.demonstrated,
    },
  ];

  const matchesFilter = (row: FitEvaluationRow) =>
    filter === "all" ? true : row.evaluation?.status === filter;

  return (
    <div className="flex w-full min-w-0 flex-col gap-5 text-left">
      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-950/25 px-4 py-3"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <LuCircleAlert
              className="mt-0.5 size-4 shrink-0 text-amber-400"
              aria-hidden
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-amber-100">
                Evaluation failed
              </p>
              <p className="mt-0.5 text-xs text-zinc-300">
                Something went wrong. Please try again.
              </p>
            </div>
          </div>
          {onRetry ? (
            <button
              type="button"
              disabled={retrying}
              onClick={onRetry}
              className="group block shrink-0 cursor-pointer duration-200 hover:drop-shadow-[0_0_16px_rgb(255_255_255_/_0.35)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <SlantFace
                side="right"
                size="compact-sm"
                icon={
                  <LuRotateCw
                    className={`size-3.5 md:size-4 ${retrying ? "animate-spin" : ""}`}
                    strokeWidth={2.25}
                    aria-hidden
                  />
                }
                label={retrying ? "Retrying…" : "Retry"}
                bgClass="bg-white"
                textClass="text-zinc-900"
              />
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Top card */}
      <section className=" p-2">
        {/* 1. Label + verdict + 2. Headline + highlighted summary */}
        <div className="">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-teal-400">
              ROLE FIT EVALUATION
            </p>
            {evaluation.overview.verdict ? (
              <VerdictBadge verdict={evaluation.overview.verdict} />
            ) : null}
          </div>

          {!embedded ? (
            <div className="mt-2">
              <h2 className="text-xl font-semibold leading-tight text-zinc-50 sm:text-2xl">
                {job.title}
              </h2>
              {job.company?.trim() ? (
                <p className="mt-0.5 text-sm text-zinc-400">{job.company}</p>
              ) : null}
            </div>
          ) : null}

          <p className="mt-3 text-xl font-semibold leading-snug text-zinc-100 sm:text-2xl">
            {evaluation.overview.headline}
          </p>
          <p className="mt-4 text-base leading-relaxed text-zinc-300">
            {renderHighlightedSummary(
              evaluation.overview.summary,
              evaluation.overview.summaryHighlights,
            )}
          </p>
        </div>

        {/* 3. Fit meter */}
        {meter.totalCount > 0 ? (
          <div className="my-8 border-b border-white/[0.08] pb-8">
            <div className="rounded-xl shadow-[0_16px_40px_-12px_rgb(0_0_0_/_0.4),inset_0_1px_0_1px_rgb(255_255_255_/_0.08)] bg-zinc-800 p-4">

            <p className="mb-3 text-base font-medium text-zinc-300">
              <span className="font-semibold text-emerald-400">
                {meter.metCount}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-zinc-100">
                {meter.totalCount}
              </span>{" "}
              requirements met
              {meter.mustHave.total > 0 ? (
                <>
                  <span className="mx-1.5 text-zinc-500">·</span>
                  <span
                    className={`font-semibold ${
                      meter.mustHave.met === meter.mustHave.total
                        ? "text-emerald-400"
                        : meter.mustHave.met > 0
                          ? "text-amber-300"
                          : "text-red-400"
                    }`}
                  >
                    {meter.mustHave.met} of {meter.mustHave.total}
                  </span>{" "}
                  must-haves met
                </>
              ) : null}
            </p>
            <div
              className="flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-800"
              role="img"
              aria-label={`${meter.metCount} of ${meter.totalCount} requirements met`}
            >
              {(
                [
                  {
                    key: "demonstrated",
                    label: "Match",
                    count: meter.counts.demonstrated,
                    color: "bg-green-500",
                  },
                  {
                    key: "transferable",
                    label: "Partial match",
                    count: meter.counts.transferable,
                    color: "bg-cyan-500",
                  },
                  {
                    key: "not_established",
                    label: "Not shown",
                    count: meter.counts.not_established,
                    color: "bg-amber-500",
                  },
                  {
                    key: "gap",
                    label: "Gap",
                    count: meter.counts.gap,
                    color: "bg-red-500",
                  },
                ] as const
              )
                .filter((seg) => seg.count > 0)
                .map((seg) => (
                  <div
                    key={seg.key}
                    style={{ width: `${(seg.count / meter.totalCount) * 100}%` }}
                    title={`${seg.label}: ${seg.count}`}
                    aria-label={`${seg.label}: ${seg.count}`}
                    className={seg.color}
                  />
                ))}
            </div>

            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-500" aria-hidden />
                Match ({meter.counts.demonstrated})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-cyan-500" aria-hidden />
                Partial match ({meter.counts.transferable})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-amber-500" aria-hidden />
                Not shown ({meter.counts.not_established})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-red-500" aria-hidden />
                Gap ({meter.counts.gap})
              </span>
            </div>
            </div>
          </div>
        ) : null}

        {/* 4. Critical gaps strip */}
        {criticalGaps.length > 0 ? (
          <div className="my-8 border-b border-white/[0.08] pb-8">
            <p className="font-mono text-sm font-bold uppercase tracking-[0.12em] text-zinc-400">
              Gaps to close
            </p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {criticalGaps.map((gap, idx) => (
                <li
                  key={`${gap.label}-${idx}`}
                  className="rounded-md border border-amber-700/80 bg-amber-500/50 px-3 py-1.5 text-sm font-medium text-white shadow-sm"
                >
                  {gap.label}
                </li>
              ))}
            </ul>
            {criticalGaps.some((gap) => Boolean(gap.bridge)) ? (
              <ul className="mt-4 space-y-2 pt-3">
                {criticalGaps
                  .filter((gap) => Boolean(gap.bridge))
                  .map((gap, idx) => (
                    <li
                      key={`${gap.label}-bridge-${idx}`}
                      className="mb-2 flex items-start gap-2.5 text-base"
                    >
                      <LuCircleAlert
                        className="mt-1 size-4 shrink-0 text-amber-400"
                        aria-hidden
                      />
                      <div className="min-w-0">
                        <span className="font-semibold text-zinc-100">
                          {gap.label}
                        </span>
                        <span className="text-zinc-400">
                          {" "}
                          — How he closes it: {gap.bridge}
                        </span>
                      </div>
                    </li>
                  ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {/* 5. Strongest areas + Key strengths */}
        {areas.length > 0 || keyStrengths.length > 0 ? (
          <div className="my-8 border-b border-white/[0.08] pb-8">
            {areas.length > 0 ? (
              <div>
            <p className="font-mono text-sm font-bold uppercase tracking-[0.12em] text-zinc-400">
              Strongest areas
            </p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {areas.map((area) => (
                <li
                  key={area}
                  className="rounded-md shadow-sm bg-green-800 border border-emerald-700 px-3 py-1.5 text-sm font-medium text-white"
                >
                  {area}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

            {keyStrengths.length > 0 ? (
              <ul
                className={
                  areas.length > 0
                    ? "mt-4 space-y-2 pt-3"
                    : "space-y-2"
                }
              >
            {keyStrengths.map((strength) => (
              <li
                key={strength.title}
                className="flex items-start gap-2.5 text-base mb-2"
              >
                <LuCheck
                  className="mt-0.5 size-4 shrink-0 text-emerald-400"
                  aria-hidden
                />
                <div className="min-w-0">
                  <span className="font-semibold text-zinc-100">
                    {strength.title}
                  </span>
                  <span className="text-zinc-400"> — {strength.explanation}</span>
                </div>
              </li>
            ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Requirement assessment list */}
      <section className="min-w-0 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-mono text-base font-bold uppercase tracking-[0.14em] text-zinc-300">
            Requirement assessment
          </h3>
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filter requirements by status"
          >
            {filterChips.map((chip) => {
              const active = filter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(chip.key)}
                  className={`cursor-pointer rounded-full px-3.5 py-2 font-mono text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400 ${
                    active
                      ? " bg-zinc-700 text-zinc-100"
                      : " bg-zinc-700/30 text-zinc-300 hover:border-zinc-500 hover:text-white"
                  }`}
                >
                  {chip.label} ({chip.count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 space-y-5">
          {groups.map((group) => {
            const visibleRows = group.rows.filter(matchesFilter);
            if (visibleRows.length === 0) return null;

            if (group.id === "baseline") {
              return (
                <div
                  key={group.id}
                  className="rounded-xl border border-zinc-700/45 bg-zinc-950/40"
                >
                  <button
                    type="button"
                    aria-expanded={baselineOpen}
                    onClick={() => setBaselineOpen((prev) => !prev)}
                    className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-300 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400"
                  >
                    <span>
                      {group.title} ({visibleRows.length})
                    </span>
                    <LuChevronDown
                      className={`size-4 transition-transform duration-150 ${
                        baselineOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden
                    />
                  </button>
                  {baselineOpen ? (
                    <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06] px-3.5 py-1">
                      {visibleRows.map((row) => (
                        <li
                          key={row.requirement.id}
                          className="flex items-center justify-between gap-2 py-2 text-xs"
                        >
                          <span className="min-w-0 truncate text-zinc-200">
                            {row.requirement.name}
                          </span>
                          {row.evaluation ? (
                            <span
                              className={`shrink-0 font-mono text-[10px] font-bold uppercase ${verdictBadgeClass(row.evaluation.status)}`}
                            >
                              {verdictLabel(row.evaluation.status)}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              );
            }

            const isGroupOpen = openGroups[group.id] ?? true;

            return (
              <div key={group.id}>
                <button
                  type="button"
                  aria-expanded={isGroupOpen}
                  onClick={() =>
                    setOpenGroups((prev) => ({
                      ...prev,
                      [group.id]: !(prev[group.id] ?? true),
                    }))
                  }
                  className={`flex w-full border border-b-zinc-800/80 border-transparent pb-3 cursor-pointer items-center justify-between py-1 text-left font-mono text-sm font-bold uppercase tracking-[0.14em] transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400 ${
                    group.id === "must_haves"
                      ? "text-zinc-200"
                      : "text-zinc-400"
                  }`}
                >
                  <span>
                    {group.title}
                    <span className="ml-2 font-normal text-zinc-500">
                      ({visibleRows.length})
                    </span>
                  </span>
                  <LuChevronDown
                    className={`size-4 shrink-0 transition-transform duration-150 ${
                      isGroupOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden
                  />
                </button>
                {isGroupOpen ? (
                  <div className="mt-1.5">
                    {visibleRows.map((row) => (
                      <RequirementAssessmentRow
                        key={row.requirement.id}
                        row={row}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <p className="pb-2 text-[11px] text-zinc-500">
        Generated {new Date(evaluation.generatedAt).toLocaleString()} · Evidence
        from portfolio knowledge only
      </p>
    </div>
  );
}
