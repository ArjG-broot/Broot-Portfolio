import assert from "node:assert/strict";
import test from "node:test";
import {
  additionalPreferredRequirements,
  engineeringCapabilityRequirements,
  responsibilityRequirements,
  softSkillRequirements,
} from "@/lib/jd-extract-view";
import {
  IDEA_ELAN_COVERAGE_TOPICS,
  IDEA_ELAN_EXTRACTION_JSON,
  IDEA_ELAN_JD_TEXT,
} from "@/server/recruiter/fixtures/idea-elan-fullstack-fresher.fixture";
import { parseJdExtractJson } from "./jd-extract-schema";

function requirementTextBlob(
  requirements: Array<{ name: string; originalText: string; relationship?: { members: string[] } | null }>,
): string {
  return requirements
    .flatMap((req) => [
      req.name,
      req.originalText,
      ...(req.relationship?.members ?? []),
    ])
    .join(" ")
    .toLowerCase();
}

test("Idea Elan fixture parses and meets comprehensive coverage expectations", () => {
  const parsed = parseJdExtractJson(JSON.stringify(IDEA_ELAN_EXTRACTION_JSON));
  assert.equal(parsed.ok, true, parsed.ok ? "" : parsed.error);
  if (!parsed.ok) return;

  const { requirements } = parsed.data;
  assert.ok(requirements.length >= 35, `expected broad extraction, got ${requirements.length}`);

  const ids = requirements.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length, "requirement ids must be unique");

  const blob = requirementTextBlob(requirements);
  for (const topic of IDEA_ELAN_COVERAGE_TOPICS) {
    assert.ok(
      blob.includes(topic.toLowerCase()),
      `missing coverage topic: ${topic}`,
    );
  }

  const preferred = requirements.filter((r) => r.priority === "preferred");
  const required = requirements.filter((r) => r.priority === "required");
  assert.ok(preferred.length >= 5);
  assert.ok(required.length >= 20);

  assert.ok(softSkillRequirements(requirements).length >= 3);
  assert.ok(responsibilityRequirements(requirements).length >= 10);
  assert.ok(engineeringCapabilityRequirements(requirements).length >= 1);
  assert.ok(additionalPreferredRequirements(requirements).length >= 3);

  const backend = requirements.find((r) => r.id === "tech_backend_stack");
  assert.equal(backend?.relationship?.type, "or");
  assert.deepEqual(backend?.relationship?.members, [
    "Node.js",
    "Python",
    ".NET Core",
  ]);

  const devops = requirements.find((r) => r.id === "pref_devops_cloud");
  assert.equal(devops?.relationship?.type, "or");
  assert.equal(devops?.priority, "preferred");
  assert.ok(devops?.relationship?.members.some((m) => /docker/i.test(m)));
  assert.ok(devops?.relationship?.members.some((m) => /ci\/cd/i.test(m)));
  assert.ok((devops?.keywords ?? []).some((k) => /docker/i.test(k)));

  const capBlob = engineeringCapabilityRequirements(requirements)
    .flatMap((r) => [r.originalText, r.name, ...(r.keywords ?? [])])
    .join(" ")
    .toLowerCase();
  assert.ok(capBlob.includes("oop"));
  assert.ok(capBlob.includes("data structures"));
  assert.ok(capBlob.includes("algorithm"));

  const sentenceCategories = new Set([
    "responsibility",
    "engineering_capability",
    "education",
    "experience",
    "soft_skill",
    "domain_knowledge",
  ]);
  for (const req of requirements) {
    assert.ok(Array.isArray(req.keywords));
    if (!sentenceCategories.has(req.category)) continue;
    const sentence = req.originalText.trim();
    assert.ok(
      sentence.split(/\s+/).length >= 2,
      `one-word originalText for ${req.category}: ${req.id} — ${sentence}`,
    );
    assert.notEqual(
      sentence.toLowerCase(),
      req.keywords.map((k) => k.toLowerCase()).join(" "),
      `originalText replaced by keywords for ${req.id}`,
    );
  }

  for (const req of requirements) {
    const source = IDEA_ELAN_JD_TEXT.toLowerCase();
    const fragment = req.originalText.trim().toLowerCase().slice(0, 24);
    if (fragment.length < 8) continue;
    assert.ok(
      source.includes(fragment) ||
        req.originalText
          .split(/\W+/)
          .filter((w) => w.length > 4)
          .some((word) => source.includes(word.toLowerCase())),
      `originalText not grounded in JD: ${req.id} — ${req.originalText}`,
    );
  }

  const feEcoGroup = parsed.data.technicalSkillPresentation.find(
    (g) => g.id === "backend_core",
  );
  const backendInGroup = requirements.find((r) => r.id === "tech_backend_stack");
  assert.ok(feEcoGroup?.requirementIds.includes("tech_backend_stack"));
  assert.equal(backendInGroup?.relationship?.type, "or");
});

test("parseJdExtractJson rejects duplicate requirement ids", () => {
  const duplicate = {
    ...IDEA_ELAN_EXTRACTION_JSON,
    requirements: [
      IDEA_ELAN_EXTRACTION_JSON.requirements[0],
      { ...IDEA_ELAN_EXTRACTION_JSON.requirements[0] },
    ],
  };
  const parsed = parseJdExtractJson(JSON.stringify(duplicate));
  assert.equal(parsed.ok, false);
  if (parsed.ok) return;
  assert.ok(
    parsed.issues.some((issue) => /duplicate requirement id/i.test(issue.message)),
  );
});