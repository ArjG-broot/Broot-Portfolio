import type {
  JdExtractResult,
  JdRequirement,
  JdTechnicalSkillPresentationGroup,
} from "@/server/recruiter/jd-extract-schema";

export type JdPreviewMetrics = {
  experienceYears: string;
  totalRequirements: number;
  educationCount: number;
};

export type JdPreviewMetricTile = {
  label: string;
  value: string;
};

export function displayExperienceYears(
  job: JdExtractResult["job"],
  requirements: JdRequirement[],
): string {
  const fromJob = job.experienceYears?.trim();
  if (fromJob) return fromJob;

  const fromReq = experienceYearsFromRequirements(requirements);
  return fromReq ?? "Not specified";
}

function experienceYearsFromRequirements(
  requirements: JdRequirement[],
): string | null {
  for (const req of requirements) {
    if (req.category !== "experience") continue;
    if (req.experienceYears != null && String(req.experienceYears).trim()) {
      return String(req.experienceYears).trim();
    }
    const match = req.originalText.match(/(\d+\+?\s*years?)/i);
    if (match) return match[1]?.trim() ?? null;
  }
  return null;
}

export function computePreviewMetrics(data: JdExtractResult): JdPreviewMetrics {
  return {
    experienceYears: displayExperienceYears(data.job, data.requirements),
    totalRequirements: data.requirements.length,
    educationCount: data.requirements.filter((r) => r.category === "education")
      .length,
  };
}

/** Up to four header metrics; omit education when the JD has none. */
export function previewMetricTiles(data: JdExtractResult): JdPreviewMetricTile[] {
  const { job, requirements } = data;
  const metrics = computePreviewMetrics(data);
  const tiles: JdPreviewMetricTile[] = [];

  const expYears = metrics.experienceYears;
  if (expYears && expYears !== "Not specified") {
    tiles.push({ label: "Experience", value: expYears });
  }

  tiles.push({ label: "Requirements", value: String(metrics.totalRequirements) });

  const responsibilityCount = requirements.filter(
    (r) => r.category === "responsibility",
  ).length;
  const preferredCount = requirements.filter(
    (r) => r.priority === "preferred" || r.priority === "optional",
  ).length;
  const requiredCount = requirements.filter((r) => r.priority === "required").length;

  if (metrics.educationCount > 0) {
    tiles.push({ label: "Education", value: String(metrics.educationCount) });
  } else if (responsibilityCount > 0) {
    tiles.push({ label: "Responsibilities", value: String(responsibilityCount) });
  } else if (requiredCount > 0) {
    tiles.push({ label: "Required", value: String(requiredCount) });
  }

  const seniority = job.seniority?.trim();
  const hasResponsibilitiesTile = tiles.some((t) => t.label === "Responsibilities");

  if (preferredCount > 0) {
    tiles.push({ label: "Preferred", value: String(preferredCount) });
  } else if (seniority) {
    tiles.push({ label: "Seniority", value: seniority });
  } else if (responsibilityCount > 0 && !hasResponsibilitiesTile) {
    tiles.push({ label: "Responsibilities", value: String(responsibilityCount) });
  } else if (metrics.educationCount > 0 && responsibilityCount > 0) {
    tiles.push({ label: "Responsibilities", value: String(responsibilityCount) });
  }

  return tiles.slice(0, 4);
}

export function requirementsById(
  requirements: JdRequirement[],
): Map<string, JdRequirement> {
  return new Map(requirements.map((req) => [req.id, req]));
}

export function resolvePresentationGroups(
  data: JdExtractResult,
): JdTechnicalSkillPresentationGroup[] {
  const byId = requirementsById(data.requirements);
  return data.technicalSkillPresentation
    .map((group) => ({
      ...group,
      requirementIds: group.requirementIds.filter((id) => byId.has(id)),
    }))
    .filter((group) => group.requirementIds.length > 0);
}

export function experienceRequirements(
  requirements: JdRequirement[],
): JdRequirement[] {
  return requirements.filter(
    (r) =>
      r.category === "experience" ||
      (r.category === "engineering_capability" &&
        /experience|years|tenure/i.test(r.originalText)),
  );
}

export function educationRequirements(
  requirements: JdRequirement[],
): JdRequirement[] {
  return requirements.filter((r) => r.category === "education");
}

export function responsibilityRequirements(
  requirements: JdRequirement[],
): JdRequirement[] {
  return requirements.filter((r) => r.category === "responsibility");
}

export function engineeringCapabilityRequirements(
  requirements: JdRequirement[],
): JdRequirement[] {
  return requirements.filter(
    (r) =>
      r.category === "engineering_capability" &&
      !/experience|years|tenure/i.test(r.originalText),
  );
}

export function softSkillRequirements(
  requirements: JdRequirement[],
): JdRequirement[] {
  return requirements.filter((r) => r.category === "soft_skill");
}

/** Preferred / optional qualifications not shown under technical skills or responsibilities. */
export function additionalPreferredRequirements(
  requirements: JdRequirement[],
): JdRequirement[] {
  return requirements.filter(
    (r) =>
      (r.priority === "preferred" || r.priority === "optional") &&
      r.category !== "technical_skill" &&
      r.category !== "responsibility",
  );
}

/** @deprecated Use engineeringCapabilityRequirements + softSkillRequirements + additionalPreferredRequirements */
export function otherQualificationRequirements(
  requirements: JdRequirement[],
): JdRequirement[] {
  return [
    ...engineeringCapabilityRequirements(requirements),
    ...softSkillRequirements(requirements),
    ...requirements.filter((r) => r.category === "domain_knowledge"),
  ];
}

/** Pills to render for one requirement (members for OR/AND; otherwise the name). */
export function pillLabelsForRequirement(req: JdRequirement): string[] {
  if (req.relationship?.members.length) {
    return req.relationship.members;
  }
  return [req.name];
}

export type HighlightSpan = {
  text: string;
  highlight: boolean;
};

/** Split a requirement sentence so matching keywords can be highlighted without rewriting it. */
export function highlightKeywordSpans(
  text: string,
  keywords: string[] | undefined,
): HighlightSpan[] {
  const terms = [...(keywords ?? [])]
    .map((keyword) => keyword.trim())
    .filter((keyword) => keyword.length > 1)
    .sort((left, right) => right.length - left.length);

  if (text.length === 0) return [];
  if (terms.length === 0) return [{ text, highlight: false }];

  const escaped = terms.map((term) =>
    term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  );
  const matcher = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(matcher);
  const lowerTerms = new Set(terms.map((term) => term.toLowerCase()));

  return parts
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      highlight: lowerTerms.has(part.toLowerCase()),
    }));
}