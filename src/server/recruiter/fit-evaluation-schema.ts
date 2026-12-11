import { z, type ZodIssue } from "zod";

export const FIT_STATUSES = [
  "demonstrated",
  "transferable",
  "not_established",
  "gap",
] as const;

export type FitStatus = (typeof FIT_STATUSES)[number];

export const FIT_VERDICTS = ["strong", "good", "partial", "weak"] as const;
export type FitVerdictLevel = (typeof FIT_VERDICTS)[number];

const summaryHighlightSchema = z.object({
  text: z.string().min(1),
  kind: z.enum(["strength", "gap"]),
});

const criticalGapSchema = z.object({
  requirementIds: z.array(z.string().min(1)).min(1),
  label: z.string().min(1),
  bridge: z.string().nullable().default(null),
});

const keyStrengthSchema = z.object({
  title: z.string().min(1),
  explanation: z.string().min(1),
  requirementIds: z.array(z.string().min(1)).min(1),
});

const overviewSchema = z.object({
  verdict: z.enum(FIT_VERDICTS).optional(),
  headline: z.string().min(1),
  summary: z.string().min(1),
  summaryHighlights: z.array(summaryHighlightSchema).optional(),
  criticalGaps: z.array(criticalGapSchema).optional(),
  strongestAreas: z.array(z.string().min(1)).optional(),
  keyStrengths: z.array(keyStrengthSchema).default([]),
});

function normalizeEvaluationRowInput(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }
  const record = { ...(value as Record<string, unknown>) };
  if (
    typeof record.explanation !== "string" &&
    typeof record.reasoning === "string"
  ) {
    record.explanation = record.reasoning;
  }
  return record;
}

const evaluationRowSchema = z.preprocess(
  normalizeEvaluationRowInput,
  z.object({
    requirementId: z.string().min(1),
    status: z.enum(FIT_STATUSES),
    explanation: z.string().min(1),
    reasoning: z.string().min(1).optional(),
    evidence: z.array(z.string().min(1)).default([]),
    displayRank: z.number().int().positive().optional(),
    isBaseline: z.boolean().optional(),
    bridge: z.string().nullable().optional(),
  }),
);

export const fitEvaluationModelOutputSchema = z.object({
  overview: overviewSchema,
  evaluations: z.array(evaluationRowSchema).min(1),
});

export const fitEvaluationResponseSchema = fitEvaluationModelOutputSchema.extend({
  generatedAt: z.string().min(1),
});

export type FitSummaryHighlight = z.infer<typeof summaryHighlightSchema>;
export type FitCriticalGap = z.infer<typeof criticalGapSchema>;
export type FitKeyStrength = z.infer<typeof keyStrengthSchema>;
export type FitEvaluationOverview = z.infer<typeof overviewSchema>;
export type FitRequirementEvaluation = z.infer<typeof evaluationRowSchema>;
export type FitEvaluationModelOutput = z.infer<
  typeof fitEvaluationModelOutputSchema
>;
export type FitEvaluationResponse = z.infer<typeof fitEvaluationResponseSchema>;

export type FitValidationIssue = {
  path: string;
  message: string;
  code: string;
};

export function formatZodValidationIssues(issues: ZodIssue[]): FitValidationIssue[] {
  return issues.map((issue) => ({
    path: issue.path.length > 0 ? issue.path.join(".") : "(root)",
    message: issue.message,
    code: issue.code,
  }));
}

export function parseFitEvaluationJson(raw: string): {
  ok: true;
  data: FitEvaluationModelOutput;
} | {
  ok: false;
  error: string;
  issues: FitValidationIssue[];
} {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const jsonText =
    start !== -1 && end > start ? cleaned.slice(start, end + 1) : cleaned;

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: "Model returned invalid JSON.",
      issues: [{ path: "(root)", message: "JSON parse failed", code: "parse" }],
    };
  }

  const result = fitEvaluationModelOutputSchema.safeParse(parsed);
  if (!result.success) {
    const issues = formatZodValidationIssues(result.error.issues);
    return {
      ok: false,
      error: issues.map((i) => `${i.path}: ${i.message}`).join("; "),
      issues,
    };
  }

  return { ok: true, data: result.data };
}

export function sortEvaluationsByDisplayRank(
  evaluations: FitRequirementEvaluation[],
): FitRequirementEvaluation[] {
  return [...evaluations].sort((a, b) => {
    const rankA = a.displayRank ?? Number.MAX_SAFE_INTEGER;
    const rankB = b.displayRank ?? Number.MAX_SAFE_INTEGER;
    return rankA - rankB;
  });
}

export function attachGeneratedAt(
  modelOutput: z.infer<typeof fitEvaluationModelOutputSchema>,
  generatedAt: string,
): FitEvaluationResponse {
  return {
    ...modelOutput,
    evaluations: sortEvaluationsByDisplayRank(modelOutput.evaluations),
    generatedAt,
  };
}

/** Ensure the model evaluated every supplied requirement id and new schema invariants. */
export function validateEvaluationCoverage(
  response: FitEvaluationModelOutput,
  expectedRequirementIds: string[],
): string | null {
  const expected = new Set(expectedRequirementIds);
  const seen = new Set<string>();
  const seenRanks = new Set<number>();
  const evalById = new Map<string, FitRequirementEvaluation>();

  for (const row of response.evaluations) {
    if (seen.has(row.requirementId)) {
      return `Duplicate evaluation for requirementId: ${row.requirementId}`;
    }
    seen.add(row.requirementId);
    if (!expected.has(row.requirementId)) {
      return `Unexpected requirementId in evaluations: ${row.requirementId}`;
    }
    if (row.displayRank !== undefined) {
      if (seenRanks.has(row.displayRank)) {
        return `Duplicate displayRank in evaluations: ${row.displayRank}`;
      }
      seenRanks.add(row.displayRank);
    }
    evalById.set(row.requirementId, row);
  }

  for (const id of expected) {
    if (!seen.has(id)) {
      return `Missing evaluation for requirementId: ${id}`;
    }
  }

  if (response.overview.summaryHighlights) {
    for (const highlight of response.overview.summaryHighlights) {
      if (!response.overview.summary.includes(highlight.text)) {
        return `summaryHighlights text must be an exact substring of summary: "${highlight.text}"`;
      }
    }
  }

  if (response.overview.criticalGaps) {
    for (const gap of response.overview.criticalGaps) {
      for (const id of gap.requirementIds) {
        const row = evalById.get(id);
        if (!row) {
          return `criticalGaps references unknown requirementId: ${id}`;
        }
        if (row.status !== "gap" && row.status !== "not_established") {
          return `criticalGaps requirementId ${id} must have status "gap" or "not_established" (got "${row.status}")`;
        }
      }
    }
  }

  if (response.overview.keyStrengths.length > 3) {
    return `keyStrengths must have at most 3 items (got ${response.overview.keyStrengths.length})`;
  }

  for (const strength of response.overview.keyStrengths) {
    for (const id of strength.requirementIds) {
      const row = evalById.get(id);
      if (!row) {
        return `keyStrengths references unknown requirementId: ${id}`;
      }
      if (row.isBaseline) {
        return `keyStrengths must not reference baseline requirementId: ${id}`;
      }
    }
  }

  return null;
}

export function fitEvaluationJsonSchemaHint(): string {
  return JSON.stringify(
    {
      overview: {
        verdict: "strong | good | partial | weak",
        headline: "string (max 14 words)",
        summary: "string (max 2 sentences, 55 words total)",
        summaryHighlights: [
          {
            text: "exact verbatim substring of summary",
            kind: "strength | gap",
          },
        ],
        criticalGaps: [
          {
            requirementIds: ["req_id"],
            label: "string (max 6 words)",
            bridge: "string (max 14 words) or null",
          },
        ],
        strongestAreas: ["short label (2 to 4 items, max 4 words each)"],
        keyStrengths: [
          {
            title: "string (max 5 words)",
            explanation: "string (max 20 words)",
            requirementIds: ["req_id"],
          },
        ],
      },
      evaluations: [
        {
          requirementId: "req_id",
          status: "demonstrated | transferable | not_established | gap",
          reasoning: "string (1 sentence, max 18 words)",
          evidence: ["at most 2 short strings (empty [] for gap/not_established/baseline)"],
          displayRank: 1,
          isBaseline: false,
          bridge: "string (max 14 words) or null",
        },
      ],
      generatedAt: "ISO-8601 datetime string",
    },
    null,
    2,
  );
}