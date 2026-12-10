"use client";

import { useId, useMemo } from "react";
import { LuChevronDown } from "react-icons/lu";
import {
  additionalPreferredRequirements,
  previewMetricTiles,
  educationRequirements,
  engineeringCapabilityRequirements,
  experienceRequirements,
  highlightKeywordSpans,
  pillLabelsForRequirement,
  requirementsById,
  resolvePresentationGroups,
  responsibilityRequirements,
  softSkillRequirements,
} from "@/lib/jd-extract-view";
import type {
  JdExtractEditableState,
  JdRequirement,
} from "./recruiter-jd-types";

function priorityPillClass(priority: JdRequirement["priority"]): string {
  switch (priority) {
    case "required":
      return "border-red-700/45 bg-red-950/35 text-red-100/70";
    case "preferred":
      return "border-amber-700/35 bg-amber-950/25 text-amber-100/70";
    default:
      return "border-zinc-600/45 bg-zinc-900/55 text-zinc-300";
  }
}

function TechPill({
  label,
  priority,
  title,
}: {
  label: string;
  priority: JdRequirement["priority"];
  title?: string;
}) {
  return (
    <span
      title={title}
      className={`inline-flex items-center rounded-full border py-1 text-sm px-2.5 font-mono text-[11px] tracking-wide ${priorityPillClass(priority)}`}
    >
      {label}
    </span>
  );
}

function TechnicalSkillCard({
  title,
  requirements,
}: {
  title: string;
  requirements: JdRequirement[];
}) {
  return (
    <div className="mb-3 ">
      <h4 className="text-sm font-semibold tracking-tight text-zinc-300">{title}</h4>
      <div className="mt-3 flex flex-wrap gap-2">
        {requirements.flatMap((req) =>
          pillLabelsForRequirement(req).map((label) => (
            <TechPill
              key={`${req.id}-${label}`}
              label={label}
              priority={req.priority}
              title={req.originalText}
            />
          )),
        )}
      </div>
    </div>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/8 bg-zinc-950/50 px-3 py-2.5 text-center">
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500">
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold tabular-nums text-zinc-50">{value}</p>
    </div>
  );
}

function SectionHeading({ number, title }: { number: string; title: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="font-mono text-base font-bold text-red-500/90">{number}</span>
      <h3 className="text-base font-semibold tracking-tight text-zinc-100">{title}</h3>
    </div>
  );
}

function RequirementSentence({ req }: { req: JdRequirement }) {
  const sentence = req.originalText.trim() || req.name;
  const keywords = req.keywords ?? [];
  const spans = highlightKeywordSpans(sentence, keywords);
  return (
    <li>
      <p className="text-base leading-relaxed text-zinc-200">
        {spans.map((span, index) =>
          span.highlight ? (
            <strong
              key={`${req.id}-h-${index}`}
              className="font-semibold text-zinc-50"
            >
              {span.text}
            </strong>
          ) : (
            <span key={`${req.id}-t-${index}`}>{span.text}</span>
          ),
        )}
        {req.priority === "preferred" || req.priority === "optional" ? (
          <span className="ml-2 align-middle font-mono text-[10px] uppercase tracking-wide text-amber-200/65">
            {req.priority}
          </span>
        ) : null}
      </p>
    </li>
  );
}

function RequirementList({ items }: { items: JdRequirement[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="list-outside list-disc space-y-3 pl-5 marker:text-red-500/85">
      {items.map((req) => (
        <RequirementSentence key={req.id} req={req} />
      ))}
    </ul>
  );
}

export function RecruiterJdPreview({
  data,
  expanded = true,
  collapsible = false,
  onToggleExpanded,
  onUpdateJobField,
  onRenameRequirement: _onRenameRequirement,
  onPriorityRequirement: _onPriorityRequirement,
}: {
  data: JdExtractEditableState;
  expanded?: boolean;
  collapsible?: boolean;
  onToggleExpanded?: () => void;
  onUpdateJobField: (
    field: "title" | "company" | "domain" | "seniority" | "summary" | "experienceYears",
    value: string,
  ) => void;
  onRenameRequirement: (id: string, name: string) => void;
  onPriorityRequirement: (id: string, priority: JdRequirement["priority"]) => void;
}) {
  void _onRenameRequirement;
  void _onPriorityRequirement;
  const titleId = useId();
  const { job, requirements } = data;

  const byId = useMemo(() => requirementsById(requirements), [requirements]);
  const metricTiles = useMemo(() => previewMetricTiles(data), [data]);
  const techGroups = useMemo(() => resolvePresentationGroups(data), [data]);
  const experience = useMemo(
    () =>
      experienceRequirements(requirements).filter((r) => r.priority === "required"),
    [requirements],
  );
  const education = useMemo(() => educationRequirements(requirements), [requirements]);
  const engineeringCaps = useMemo(
    () => engineeringCapabilityRequirements(requirements),
    [requirements],
  );
  const softSkills = useMemo(() => softSkillRequirements(requirements), [requirements]);
  const additionalPreferred = useMemo(
    () => additionalPreferredRequirements(requirements),
    [requirements],
  );
  const responsibilities = useMemo(
    () => responsibilityRequirements(requirements),
    [requirements],
  );

  const hasTechnicalSkills = useMemo(
    () =>
      techGroups.some((group) =>
        group.requirementIds.some((id) => byId.has(id)),
      ),
    [techGroups, byId],
  );
  const showEducation = education.length > 0;
  const showExperience = experience.length > 0;
  const showQualifications = showEducation || showExperience;
  const qualificationsTitle =
    showEducation && showExperience
      ? "Experience & Education"
      : showEducation
        ? "Education"
        : "Experience";
  const showEngineering =
    engineeringCaps.length > 0 || softSkills.length > 0;
  const showResponsibilities = responsibilities.length > 0;
  const showPreferred = additionalPreferred.length > 0;

  const sectionKeys = useMemo(() => {
    const keys: string[] = [];
    if (hasTechnicalSkills) keys.push("tech");
    if (showQualifications) keys.push("qual");
    if (showEngineering) keys.push("eng");
    if (showResponsibilities) keys.push("resp");
    if (showPreferred) keys.push("pref");
    return keys;
  }, [
    hasTechnicalSkills,
    showQualifications,
    showEngineering,
    showResponsibilities,
    showPreferred,
  ]);

  const sectionNumber = (key: string) =>
    String(sectionKeys.indexOf(key) + 1).padStart(2, "0");

  const metricGridClass =
    metricTiles.length >= 4
      ? "mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"
      : metricTiles.length === 3
        ? "mt-4 grid grid-cols-3 gap-2"
        : metricTiles.length === 2
          ? "mt-4 grid grid-cols-2 gap-2"
          : "mt-4 grid grid-cols-1 gap-2";

  const summaryLine = [job.company, job.domain, job.seniority]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value))
    .join(" · ");

  return (
    <div className="flex w-full flex-col gap-3 text-left">
      <div className="rounded-2xl bg-zinc-950/70 p-4 shadow-[0_16px_40px_-12px_rgb(0_0_0_/_0.4),inset_0_1px_0_1px_rgb(255_255_255_/_0.08)]">
        {collapsible ? (
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-expanded={expanded}
            className="flex w-full cursor-pointer items-start justify-between gap-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400/80"
          >
            <div className="min-w-0 flex-1">
              <p className="font-mono text-sm font-bold uppercase tracking-[0.14em] text-red-400/80">
                Extracted requirements
              </p>
              <p className="mt-3 truncate text-2xl font-semibold leading-tight text-zinc-50">
                {job.title?.trim() || "Untitled role"}
              </p>
              {summaryLine ? (
                <p className="mt-1 truncate text-base text-zinc-400">{summaryLine}</p>
              ) : null}
              {!expanded && metricTiles.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {metricTiles.slice(0, 4).map((tile) => (
                    <span
                      key={tile.label}
                      className="rounded-md border border-red-800/40 bg-red-800/10 px-2 py-0.5 font-mono text-xs text-zinc-400"
                    >
                      {tile.label}: {tile.value}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
            {/* <LuChevronDown
              className={`mt-1 size-5 shrink-0 text-zinc-400 transition-transform duration-200 ${
                expanded ? "rotate-180" : ""
              }`}
              aria-hidden
            /> */}
          </button>
        ) : null}

        {expanded ? (
          <div className={collapsible ? "mt-4 border-t border-white/8 pt-4" : undefined}>
        {/* <label className="sr-only" htmlFor={titleId}>
          Job title
        </label>
        <input
          id={titleId}
          value={job.title}
          onChange={(event) =>
            onUpdateJobField("title", event.currentTarget.value)
          }
          className="w-full bg-transparent text-2xl font-semibold leading-tight text-zinc-50 outline-none focus:underline focus:decoration-red-600/50"
        />

        <div className="mt-4 flex flex-wrap gap-5">
          <p className="py-1 text-base text-zinc-300">
            {job.company?.trim() || "—"}
          </p>
          <p className="py-1 text-base text-zinc-300">
            {job.domain?.trim() || "—"}
          </p>
          <p className="py-1 text-base text-zinc-300">
            {job.seniority?.trim() || "—"}
          </p>
        </div> */}

        <p className="mt-1 text-base leading-relaxed text-zinc-300">
          {job.summary?.trim() || "—"}
        </p>

        {metricTiles.length > 0 ? (
          <div className={metricGridClass}>
            {metricTiles.map((tile) => (
              <MetricTile key={tile.label} label={tile.label} value={tile.value} />
            ))}
          </div>
        ) : null}

        {data._meta?.warnings && data._meta.warnings.length > 0 ? (
          <ul className="mt-3 space-y-1 rounded-lg border border-amber-800/40 bg-amber-950/20 p-2 text-[11px] text-amber-100/90">
            {data._meta.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        ) : null}

        {sectionKeys.length > 0 ? (
          <div className="mt-5 space-y-4">
            {hasTechnicalSkills ? (
              <>
                <SectionHeading
                  number={sectionNumber("tech")}
                  title="Technical Skills"
                />
                <div className="ml-7 mb-6 flex flex-col gap-3.5">
                  {techGroups.map((group) => {
                    const groupReqs = group.requirementIds
                      .map((id) => byId.get(id))
                      .filter((req): req is JdRequirement => req !== undefined);
                    if (groupReqs.length === 0) return null;
                    return (
                      <TechnicalSkillCard
                        key={group.id}
                        title={group.title}
                        requirements={groupReqs}
                      />
                    );
                  })}
                </div>
              </>
            ) : null}

            {showQualifications ? (
              <>
                <SectionHeading
                  number={sectionNumber("qual")}
                  title={qualificationsTitle}
                />
                <div className="ml-7 mb-5 space-y-4">
                  {showEducation ? (
                    <div>
                      <p className="font-mono text-sm font-bold uppercase tracking-[0.12em] text-zinc-500">
                        Education
                      </p>
                      <div className="mt-2">
                        <RequirementList items={education} />
                      </div>
                    </div>
                  ) : null}
                  {showExperience ? (
                    <div>
                      <p className="font-mono text-sm font-bold uppercase tracking-[0.12em] text-zinc-500">
                        Experience
                      </p>
                      <div className="mt-2">
                        <RequirementList items={experience} />
                      </div>
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}

            {showEngineering ? (
              <>
                <SectionHeading
                  number={sectionNumber("eng")}
                  title="Engineering Capabilities"
                />
                <div className="ml-7 mb-5 space-y-4">
                  {engineeringCaps.length > 0 ? (
                    <div>
                      <p className="font-mono text-sm font-bold uppercase tracking-[0.12em] text-zinc-500">
                        Fundamentals & practices
                      </p>
                      <div className="mt-2">
                        <RequirementList items={engineeringCaps} />
                      </div>
                    </div>
                  ) : null}
                  {softSkills.length > 0 ? (
                    <div>
                      <p className="font-mono text-sm font-bold uppercase tracking-[0.12em] text-zinc-500">
                        Soft skills
                      </p>
                      <div className="mt-2">
                        <RequirementList items={softSkills} />
                      </div>
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}

            {showResponsibilities ? (
              <>
                <SectionHeading
                  number={sectionNumber("resp")}
                  title="Responsibilities"
                />
                <div className="ml-7 mb-5">
                  <RequirementList items={responsibilities} />
                </div>
              </>
            ) : null}

            {showPreferred ? (
              <>
                <SectionHeading
                  number={sectionNumber("pref")}
                  title="Additional / Preferred Qualifications"
                />
                <div className="ml-7">
                  <RequirementList items={additionalPreferred} />
                </div>
              </>
            ) : null}
          </div>
        ) : null}
          </div>
        ) : null}

        {collapsible ? (
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-label={
              expanded
                ? "Collapse extracted requirements"
                : "Expand extracted requirements"
            }
            className="group/handle mt-6 flex w-full cursor-pointer flex-col items-center justify-center gap-1 pt-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400/80"
          >
            <span
              aria-hidden="true"
              className="h-[2px] w-7 rounded-full bg-zinc-500/70 transition-colors group-hover/handle:bg-zinc-300"
            />
            <span
              aria-hidden="true"
              className="h-[2px] w-7 rounded-full bg-zinc-600/70 transition-colors group-hover/handle:bg-zinc-400"
            />
          </button>
        ) : null}
      </div>
    </div>
  );
}