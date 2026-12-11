export const FIT_CHECK_STATUSES = [
  "match",
  "partial",
  "gap",
  "unknown",
  "pitch",
] as const;

export type FitCheckStatus = (typeof FIT_CHECK_STATUSES)[number];

export type FitEvidence =
  | "production"
  | "project"
  | "listed"
  | "learning"
  | "none"
  | "mixed";

export type FitCheckItem = {
  requirement: string;
  status: FitCheckStatus;
  note: string;
  priority: "required" | "preferred";
  evidence: FitEvidence;
};

const STATUS_SET = new Set<string>(FIT_CHECK_STATUSES);
const PREFERRED =
  /\b(preferred|nice[\s-]to[\s-]have|bonus|optional|a plus)\b/i;

export function parseFitCheckBlock(rawReply: string): {
  reply: string;
  fitCheck: FitCheckItem[];
} {
  const match = rawReply.match(
    /\[\[FIT_CHECK\]\]([\s\S]*?)(?:\[\[\/?FIT_CHECK\]\]|$)/i,
  );
  if (!match) {
    return { reply: rawReply.trim(), fitCheck: [] };
  }

  const reply = rawReply.replace(match[0], "").trim();
  const cleaned = match[1]
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  const jsonText =
    start !== -1 && end > start ? cleaned.slice(start, end + 1) : cleaned;

  try {
    const parsed: unknown = JSON.parse(jsonText);
    if (!Array.isArray(parsed)) {
      return { reply, fitCheck: [] };
    }

    const fitCheck = parsed
      .filter(
        (item): item is Record<string, unknown> =>
          typeof item === "object" && item !== null,
      )
      .map((item) => coerceFitItem(item))
      .filter((item) => item.requirement.length > 0 && item.note.length > 0);

    return { reply, fitCheck };
  } catch {
    return { reply, fitCheck: [] };
  }
}

function coerceFitItem(item: Record<string, unknown>): FitCheckItem {
  const requirement =
    typeof item.requirement === "string" ? item.requirement.trim() : "";
  const note = typeof item.note === "string" ? item.note.trim() : "";
  const rawStatus = typeof item.status === "string" ? item.status.trim() : "";
  const status: FitCheckStatus = STATUS_SET.has(rawStatus)
    ? (rawStatus as FitCheckStatus)
    : "unknown";
  const priority =
    item.priority === "preferred" || PREFERRED.test(requirement)
      ? "preferred"
      : "required";
  const evidence = isEvidence(item.evidence) ? item.evidence : "none";
  return { requirement, status, note, priority, evidence };
}

function isEvidence(value: unknown): value is FitEvidence {
  return (
    value === "production" ||
    value === "project" ||
    value === "listed" ||
    value === "learning" ||
    value === "none" ||
    value === "mixed"
  );
}
