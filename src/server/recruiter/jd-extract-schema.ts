import { z, type ZodIssue } from "zod";

export const REQUIREMENT_CATEGORIES = [
  "technical_skill",
  "experience",
  "education",
  "engineering_capability",
  "responsibility",
  "domain_knowledge",
  "soft_skill",
] as const;

export const REQUIREMENT_PRIORITIES = [
  "required",
  "preferred",
  "optional",
] as const;

export const IMPORTANCE_LEVELS = ["high", "medium", "low"] as const;

const RELATIONSHIP_TYPES = ["or", "and"] as const;

export type JdRelationship =
  | {
      type: (typeof RELATIONSHIP_TYPES)[number];
      members: string[];
      description?: string;
    }
  | null;

const relationshipObjectSchema = z.object({
  type: z.enum(RELATIONSHIP_TYPES),
  members: z.array(z.string().min(1)).min(1),
  description: z.string().optional(),
});

/** Coerce common LLM relationship shapes before strict validation. */
export function normalizeRelationshipInput(value: unknown): JdRelationship {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "string") {
    const trimmed = value.trim().toLowerCase();
    if (trimmed === "null" || trimmed === "none" || trimmed === "") {
      return null;
    }
    return null;
  }

  if (typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;

  const rawType = record.type ?? record.kind ?? record.relation;
  let type: "or" | "and" | undefined;
  if (typeof rawType === "string") {
    const normalized = rawType.trim().toLowerCase();
    if (
      normalized === "or" ||
      normalized === "alternative" ||
      normalized === "one_of" ||
      normalized === "one of" ||
      normalized === "either"
    ) {
      type = "or";
    } else if (
      normalized === "and" ||
      normalized === "all" ||
      normalized === "both"
    ) {
      type = "and";
    }
  }

  const memberSources = [
    record.members,
    record.alternatives,
    record.options,
    record.values,
    record.items,
  ];
  let members: string[] = [];
  for (const source of memberSources) {
    if (Array.isArray(source)) {
      members = source
        .map((item) => (typeof item === "string" ? item.trim() : String(item).trim()))
        .filter((item) => item.length > 0);
      if (members.length > 0) break;
    }
  }

  if (!type || members.length === 0) {
    return null;
  }

  const description =
    typeof record.description === "string" ? record.description : undefined;

  return { type, members, ...(description ? { description } : {}) };
}

const relationshipSchema = z.preprocess(
  normalizeRelationshipInput,
  z.union([z.null(), relationshipObjectSchema]),
);

export function normalizeKeywords(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const keywords: string[] = [];
  for (const item of value) {
    const text =
      typeof item === "string" ? item.trim() : String(item ?? "").trim();
    if (text.length === 0) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    keywords.push(text);
  }
  return keywords;
}

const requirementSchema = z.object({
  id: z.string().min(1),
  originalText: z.string().min(1),
  name: z.string().min(1),
  category: z.enum(REQUIREMENT_CATEGORIES),
  priority: z.enum(REQUIREMENT_PRIORITIES),
  importance: z.enum(IMPORTANCE_LEVELS),
  experienceYears: z.union([z.number(), z.string()]).nullable().optional(),
  relationship: relationshipSchema,
  /** Links a technical skill to a visual-only presentation card (not OR/AND). */
  presentationGroupId: z.string().nullable().optional(),
  /** Concise evaluation hints; not a substitute for originalText. */
  keywords: z.array(z.string().min(1)).default([]),
});

const technicalSkillPresentationGroupSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  requirementIds: z.array(z.string().min(1)).min(1),
});

const jobSchema = z.object({
  title: z.string().min(1),
  company: z.string().nullable().optional(),
  domain: z.string().nullable().optional(),
  seniority: z.string().nullable().optional(),
  summary: z.string().min(1),
  /** Prominent experience line e.g. "4+"; null if not stated in the JD. */
  experienceYears: z.string().nullable().optional(),
});

const sourceDocumentSchema = z.object({
  filename: z.string().optional(),
  label: z.string().optional(),
  type: z.string().optional(),
});

function normalizeRequirementRecord(req: unknown): unknown {
  if (!req || typeof req !== "object" || Array.isArray(req)) {
    return req;
  }
  const record = { ...(req as Record<string, unknown>) };
  record.relationship = normalizeRelationshipInput(record.relationship);
  if (record.experienceYears === undefined) {
    record.experienceYears = null;
  }
  if (record.presentationGroupId === undefined) {
    record.presentationGroupId = null;
  }
  record.keywords = normalizeKeywords(record.keywords);
  delete record.retrievalQuery;
  return record;
}

function normalizeRequirementsArray(value: unknown): unknown[] {
  if (!Array.isArray(value)) return [];
  return value.map(normalizeRequirementRecord);
}

function mergeRequirementsFromLegacyGroups(root: Record<string, unknown>): unknown[] {
  const merged: unknown[] = [];
  const groups = root.requirementGroups;
  if (Array.isArray(groups)) {
    for (const group of groups) {
      if (!group || typeof group !== "object") continue;
      const reqs = (group as Record<string, unknown>).requirements;
      if (Array.isArray(reqs)) {
        merged.push(...reqs);
      }
    }
  }
  if (Array.isArray(root.ungroupedRequirements)) {
    merged.push(...root.ungroupedRequirements);
  }
  return normalizeRequirementsArray(merged);
}

type RequirementParsed = z.infer<typeof requirementSchema>;

function inferTechnicalPresentation(
  requirements: RequirementParsed[],
): z.infer<typeof technicalSkillPresentationGroupSchema>[] {
  const technical = requirements.filter((r) => r.category === "technical_skill");
  if (technical.length === 0) return [];

  const byPresentation = new Map<string, string[]>();
  const unassigned: string[] = [];

  for (const req of technical) {
    if (req.presentationGroupId) {
      const list = byPresentation.get(req.presentationGroupId) ?? [];
      list.push(req.id);
      byPresentation.set(req.presentationGroupId, list);
    } else if (req.relationship?.type === "or" || req.relationship?.type === "and") {
      const pid = `auto_${req.id}`;
      byPresentation.set(pid, [req.id]);
    } else {
      unassigned.push(req.id);
    }
  }

  const groups: z.infer<typeof technicalSkillPresentationGroupSchema>[] = [];

  for (const [id, requirementIds] of byPresentation) {
    const first = technical.find((r) => r.id === requirementIds[0]);
    let title = first?.name ?? "Technologies";
    if (first?.relationship?.type === "or") {
      title = first.relationship.members.join(" / ");
    } else if (first?.relationship?.type === "and") {
      title = first.relationship.members.join(" & ");
    }
    groups.push({ id, title, requirementIds });
  }

  if (unassigned.length > 0) {
    groups.push({
      id: "technical_other",
      title: "Additional technologies",
      requirementIds: unassigned,
    });
  }

  return groups;
}

/** Fill missing fields and migrate legacy requirementGroups shape. */
export function normalizeJdExtractPayload(input: unknown): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return input;
  }

  const root = { ...(input as Record<string, unknown>) };

  if (!Array.isArray(root.sourceDocuments)) {
    root.sourceDocuments = [];
  }

  if (!Array.isArray(root.requirements)) {
    root.requirements = mergeRequirementsFromLegacyGroups(root);
  } else {
    root.requirements = normalizeRequirementsArray(root.requirements);
  }

  if (root.job && typeof root.job === "object" && !Array.isArray(root.job)) {
    const job = { ...(root.job as Record<string, unknown>) };
    if (job.experienceYears === undefined) {
      job.experienceYears = null;
    }
    root.job = job;
  }

  if (!Array.isArray(root.technicalSkillPresentation)) {
    root.technicalSkillPresentation = [];
  }

  delete root.requirementGroups;
  delete root.ungroupedRequirements;

  return root;
}

const jdExtractResultInnerSchema = z
  .object({
    job: jobSchema,
    requirements: z.array(requirementSchema).min(1),
    technicalSkillPresentation: z
      .array(technicalSkillPresentationGroupSchema)
      .default([]),
    sourceDocuments: z.array(sourceDocumentSchema).default([]),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    for (let index = 0; index < data.requirements.length; index += 1) {
      const id = data.requirements[index]?.id;
      if (!id) continue;
      if (seen.has(id)) {
        ctx.addIssue({
          code: "custom",
          message: `Duplicate requirement id: ${id}`,
          path: ["requirements", index, "id"],
        });
      }
      seen.add(id);
    }
  })
  .transform((data) => {
    let presentation = data.technicalSkillPresentation;
    if (presentation.length === 0) {
      presentation = inferTechnicalPresentation(data.requirements);
    }
    return { ...data, technicalSkillPresentation: presentation };
  });

export const jdExtractResultSchema = z.preprocess(
  normalizeJdExtractPayload,
  jdExtractResultInnerSchema,
);

const fitEvaluateRequestInnerSchema = z.object({
  job: jobSchema,
  requirements: z.array(requirementSchema).min(1),
});

export const fitEvaluateRequestSchema = z.preprocess(
  normalizeJdExtractPayload,
  fitEvaluateRequestInnerSchema,
);

export type FitEvaluateRequest = z.infer<typeof fitEvaluateRequestInnerSchema>;

export type JdRequirement = z.infer<typeof requirementSchema>;
export type JdTechnicalSkillPresentationGroup = z.infer<
  typeof technicalSkillPresentationGroupSchema
>;
export type JdExtractResult = z.infer<typeof jdExtractResultInnerSchema>;

/** @deprecated Legacy type — requirements are flat in the current schema. */
export type JdRequirementGroup = {
  id: string;
  title: string;
  requirements: JdRequirement[];
};

export type JdValidationIssue = {
  path: string;
  message: string;
  code: string;
};

export function formatZodValidationIssues(issues: ZodIssue[]): JdValidationIssue[] {
  return issues.map((issue) => ({
    path: issue.path.length > 0 ? issue.path.join(".") : "(root)",
    message: issue.message,
    code: issue.code,
  }));
}

export function formatZodIssuesForRetry(issues: JdValidationIssue[]): string {
  return issues
    .map((issue) => `- ${issue.path}: ${issue.message}`)
    .join("\n");
}

export type ParseJdExtractResult =
  | { ok: true; data: JdExtractResult }
  | {
      ok: false;
      error: string;
      issues: JdValidationIssue[];
    };

export function parseJdExtractJson(raw: string): ParseJdExtractResult {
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

  const result = jdExtractResultSchema.safeParse(parsed);
  if (!result.success) {
    const issues = formatZodValidationIssues(result.error.issues);
    return {
      ok: false,
      error: issues.map((issue) => `${issue.path}: ${issue.message}`).join("; "),
      issues,
    };
  }

  return { ok: true, data: result.data };
}

export function flattenRequirements(data: JdExtractResult): JdRequirement[] {
  return data.requirements;
}