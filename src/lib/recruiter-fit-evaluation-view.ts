import type { JdRequirement } from "@/server/recruiter/jd-extract-schema";
import type {
  FitEvaluationResponse,
  FitRequirementEvaluation,
  FitStatus as FitVerdict,
} from "@/server/recruiter/fit-evaluation-schema";

export type { FitVerdict };

export type FitEvaluationRow = {
  requirement: JdRequirement;
  evaluation: FitRequirementEvaluation | null;
};

export type FitEvaluationSection = {
  id: "required" | "preferred" | "optional";
  title: string;
  rows: FitEvaluationRow[];
};

const VERDICT_SORT_RANK: Record<FitVerdict, number> = {
  demonstrated: 0,
  transferable: 1,
  not_established: 2,
  gap: 3,
};

const PRIORITY_SECTION_ORDER: FitEvaluationSection["id"][] = [
  "required",
  "preferred",
  "optional",
];

export function verdictSortRank(status: FitVerdict): number {
  return VERDICT_SORT_RANK[status];
}

export function buildEvaluationRowMap(
  evaluations: FitRequirementEvaluation[],
): Map<string, FitRequirementEvaluation> {
  return new Map(evaluations.map((row) => [row.requirementId, row]));
}

/** One row per requirement, in extraction order within each priority bucket. */
export function buildFitEvaluationSections(
  requirements: JdRequirement[],
  evaluations: FitRequirementEvaluation[],
): FitEvaluationSection[] {
  const evalById = buildEvaluationRowMap(evaluations);

  const buckets: Record<FitEvaluationSection["id"], FitEvaluationRow[]> = {
    required: [],
    preferred: [],
    optional: [],
  };

  for (const requirement of requirements) {
    const sectionId =
      requirement.priority === "preferred"
        ? "preferred"
        : requirement.priority === "optional"
          ? "optional"
          : "required";
    buckets[sectionId].push({
      requirement,
      evaluation: evalById.get(requirement.id) ?? null,
    });
  }

  for (const key of PRIORITY_SECTION_ORDER) {
    buckets[key].sort((a, b) => {
      const rankA = a.evaluation
        ? verdictSortRank(a.evaluation.status)
        : VERDICT_SORT_RANK.gap;
      const rankB = b.evaluation
        ? verdictSortRank(b.evaluation.status)
        : VERDICT_SORT_RANK.gap;
      if (rankA !== rankB) return rankA - rankB;
      return a.requirement.name.localeCompare(b.requirement.name);
    });
  }

  const titles: Record<FitEvaluationSection["id"], string> = {
    required: "Required qualifications",
    preferred: "Preferred qualifications",
    optional: "Optional qualifications",
  };

  return PRIORITY_SECTION_ORDER.map((id) => ({
    id,
    title: titles[id],
    rows: buckets[id],
  })).filter((section) => section.rows.length > 0);
}

export function assertEvaluationCoverage(
  requirements: JdRequirement[],
  evaluation: FitEvaluationResponse,
): string | null {
  const expected = new Set(requirements.map((r) => r.id));
  const seen = new Set<string>();
  for (const row of evaluation.evaluations) {
    if (seen.has(row.requirementId)) {
      return `Duplicate evaluation for ${row.requirementId}`;
    }
    seen.add(row.requirementId);
    if (!expected.has(row.requirementId)) {
      return `Unexpected evaluation for ${row.requirementId}`;
    }
  }
  for (const id of expected) {
    if (!seen.has(id)) {
      return `Missing evaluation for ${id}`;
    }
  }
  return null;
}

export function verdictLabel(status: FitVerdict): string {
  switch (status) {
    case "demonstrated":
      return "Match";
    case "transferable":
      return "Partial match";
    case "not_established":
      return "Not shown";
    case "gap":
      return "Gap";
    default:
      return status;
  }
}

export function priorityLabel(priority: JdRequirement["priority"]): string {
  switch (priority) {
    case "required":
      return "Required";
    case "preferred":
      return "Preferred";
    case "optional":
      return "Optional";
    default:
      return priority;
  }
}

export type FitMeterResult = {
  counts: Record<FitVerdict, number>;
  totalCount: number;
  metCount: number;
  mustHave: {
    met: number;
    total: number;
  };
};

export function computeFitMeter(
  extraction: { requirements: Pick<JdRequirement, "id" | "priority" | "importance">[] },
  evaluation: Pick<FitEvaluationResponse, "evaluations">,
): FitMeterResult {
  const counts: Record<FitVerdict, number> = {
    demonstrated: 0,
    transferable: 0,
    not_established: 0,
    gap: 0,
  };

  const evalById = buildEvaluationRowMap(evaluation.evaluations);
  let mustHaveTotal = 0;
  let mustHaveMet = 0;

  for (const requirement of extraction.requirements) {
    const row = evalById.get(requirement.id);
    const status: FitVerdict = row?.status ?? "not_established";
    counts[status] += 1;

    const isMustHave =
      requirement.priority === "required" && requirement.importance === "high";
    if (isMustHave) {
      mustHaveTotal += 1;
      if (status === "demonstrated" || status === "transferable") {
        mustHaveMet += 1;
      }
    }
  }

  return {
    counts,
    totalCount: extraction.requirements.length,
    metCount: counts.demonstrated + counts.transferable,
    mustHave: {
      met: mustHaveMet,
      total: mustHaveTotal,
    },
  };
}

export type DisplayRankedGroup = {
  id: "must_haves" | "other_required" | "preferred" | "baseline";
  title: string;
  rows: FitEvaluationRow[];
};

export function buildDisplayRankedGroups(
  requirements: JdRequirement[],
  evaluations: FitRequirementEvaluation[],
): { groups: DisplayRankedGroup[]; hasDisplayRanks: boolean } {
  const evalById = buildEvaluationRowMap(evaluations);
  const reqById = new Map(requirements.map((r) => [r.id, r]));
  const hasDisplayRanks = evaluations.some((e) => e.displayRank !== undefined);

  const orderedRows: FitEvaluationRow[] = [];
  if (hasDisplayRanks) {
    const sortedEvals = [...evaluations].sort(
      (a, b) =>
        (a.displayRank ?? Number.MAX_SAFE_INTEGER) -
        (b.displayRank ?? Number.MAX_SAFE_INTEGER),
    );
    const seen = new Set<string>();
    for (const evaluation of sortedEvals) {
      const requirement = reqById.get(evaluation.requirementId);
      if (requirement) {
        orderedRows.push({ requirement, evaluation });
        seen.add(requirement.id);
      }
    }
    for (const requirement of requirements) {
      if (!seen.has(requirement.id)) {
        orderedRows.push({ requirement, evaluation: null });
      }
    }
  } else {
    for (const section of buildFitEvaluationSections(requirements, evaluations)) {
      orderedRows.push(...section.rows);
    }
  }

  const buckets: Record<DisplayRankedGroup["id"], FitEvaluationRow[]> = {
    must_haves: [],
    other_required: [],
    preferred: [],
    baseline: [],
  };

  for (const row of orderedRows) {
    if (row.evaluation?.isBaseline) {
      buckets.baseline.push(row);
      continue;
    }
    if (
      row.requirement.priority === "preferred" ||
      row.requirement.priority === "optional"
    ) {
      buckets.preferred.push(row);
      continue;
    }
    if (row.requirement.importance === "high") {
      buckets.must_haves.push(row);
    } else {
      buckets.other_required.push(row);
    }
  }

  const defs: { id: DisplayRankedGroup["id"]; title: string }[] = [
    { id: "must_haves", title: "Must-haves" },
    { id: "other_required", title: "Other required" },
    { id: "preferred", title: "Preferred" },
    { id: "baseline", title: "Baseline skills" },
  ];

  return {
    hasDisplayRanks,
    groups: defs
      .map((def) => ({
        id: def.id,
        title: def.title,
        rows: buckets[def.id],
      }))
      .filter((group) => group.rows.length > 0),
  };
}