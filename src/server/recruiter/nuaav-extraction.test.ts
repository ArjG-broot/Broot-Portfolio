import assert from "node:assert/strict";
import test from "node:test";
import {
  NUAAV_GROUPED_PREFERRED_REQUIREMENTS,
  NUAAV_JD_TEXT,
  NUAAV_PREFERRED_KEYWORD_TOPICS,
} from "@/server/recruiter/fixtures/nuaav-senior-ai-fullstack.fixture";
import { parseJdExtractJson } from "./jd-extract-schema";

function sectionBody(jdText: string, startHeading: string, endHeading?: string): string {
  const start = jdText.indexOf(startHeading);
  assert.ok(start >= 0, `missing ${startHeading}`);
  const afterStart = jdText.slice(start + startHeading.length);
  if (!endHeading) return afterStart;
  const end = afterStart.indexOf(endHeading);
  return end >= 0 ? afterStart.slice(0, end) : afterStart;
}

function bulletLines(section: string): string[] {
  return section
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("-"))
    .map((line) => line.replace(/^-\s*/, ""));
}

test("Nuaav source JD has eight responsibilities and required skill bullets", () => {
  const responsibilities = sectionBody(
    NUAAV_JD_TEXT,
    "Responsibilities",
    "\n\nQualifications",
  );
  assert.equal(bulletLines(responsibilities).length, 8);

  const qualifications = sectionBody(
    NUAAV_JD_TEXT,
    "Qualifications",
    "\n\nRequired Skills",
  );
  assert.ok(bulletLines(qualifications).some((line) => /4\+/i.test(line)));

  const required = sectionBody(
    NUAAV_JD_TEXT,
    "Required Skills",
    "\n\nPreferred Skills",
  );
  assert.equal(bulletLines(required).length, 8);
});

test("Nuaav grouped preferred fixture parses with 8–12 preferred rows and keyword coverage", () => {
  const parsed = parseJdExtractJson(
    JSON.stringify({
      job: {
        title: "Senior AI-Native Full Stack Engineer",
        company: "Nuaav",
        domain: "AI / Product Engineering",
        seniority: "Senior",
        summary:
          "AI-native full-stack role combining modern frontend/backend engineering with generative AI systems.",
        experienceYears: "4+",
      },
      requirements: [
        {
          id: "exp_years",
          originalText: "4+ years of hands-on software engineering experience.",
          name: "4+ years experience",
          category: "experience",
          priority: "required",
          importance: "high",
          relationship: null,
          keywords: ["4+ years"],
        },
        ...NUAAV_GROUPED_PREFERRED_REQUIREMENTS,
      ],
      technicalSkillPresentation: [],
      sourceDocuments: [],
    }),
  );
  assert.equal(parsed.ok, true, parsed.ok ? "" : parsed.error);
  if (!parsed.ok) return;

  const preferred = parsed.data.requirements.filter(
    (req) => req.priority === "preferred",
  );
  assert.ok(preferred.length >= 8 && preferred.length <= 12);

  const blob = preferred
    .flatMap((req) => [req.originalText, ...req.keywords])
    .join(" ")
    .toLowerCase();
  for (const topic of NUAAV_PREFERRED_KEYWORD_TOPICS) {
    assert.ok(
      blob.includes(topic.toLowerCase()),
      `missing preferred topic in fixture keywords: ${topic}`,
    );
  }
});