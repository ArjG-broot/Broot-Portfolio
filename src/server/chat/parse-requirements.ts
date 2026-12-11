export type ParsedRequirement = {
  text: string;
  priority: "required" | "preferred";
};

const HEADER =
  /^(mandatory|must[\s-]have|requirements?|responsibilities|preferred|nice[\s-]to[\s-]have|qualifications?|skills?)[:.]?\s*$/i;
const PREFERRED_HEADER = /^(preferred|nice[\s-]to[\s-]have|bonus)[:.]?\s*$/i;

function cleanLine(line: string): string {
  return line
    .replace(/^[-•*]\s*/, "")
    .replace(/[.:]+$/, "")
    .trim();
}

export function parseRequirements(paste: string): {
  role: string;
  reqs: ParsedRequirement[];
} {
  const lines = paste
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  let role = "";
  const first = lines[0];
  if (first && first.includes("—")) {
    role = first.split("—")[0]?.trim() ?? "";
  } else if (first && first.includes(" - ")) {
    role = first.split(" - ")[0]?.trim() ?? "";
  }

  let mode: "required" | "preferred" = "required";
  const reqs: ParsedRequirement[] = [];
  const seen = new Set<string>();
  let skippedRoleLine = false;

  for (const raw of lines) {
    if (!skippedRoleLine && role && raw === lines[0]) {
      skippedRoleLine = true;
      continue;
    }
    const line = cleanLine(raw);
    if (!line) continue;
    if (HEADER.test(line)) {
      mode = PREFERRED_HEADER.test(line) ? "preferred" : "required";
      continue;
    }
    const normalizedKey = line.toLowerCase();
    if (seen.has(normalizedKey)) continue;
    seen.add(normalizedKey);
    reqs.push({ text: line, priority: mode });
  }

  return { role, reqs };
}