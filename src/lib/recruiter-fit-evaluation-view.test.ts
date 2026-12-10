import assert from "node:assert/strict";
import test from "node:test";
import type { JdRequirement } from "@/server/recruiter/jd-extract-schema";
import {
  assertEvaluationCoverage,
  buildDisplayRankedGroups,
  buildFitEvaluationSections,
  computeFitMeter,
  verdictSortRank,
} from "./recruiter-fit-evaluation-view";

function req(
  partial: Pick<JdRequirement, "id" | "priority"> & Partial<JdRequirement>,
): JdRequirement {
  return {
    originalText: partial.originalText ?? partial.id,
    name: partial.name ?? partial.id,
    category: partial.category ?? "technical_skill",
    importance: partial.importance ?? "medium",
    experienceYears: null,
    relationship: null,
    presentationGroupId: null,
    keywords: [],
    ...partial,
  };
}

test("buildFitEvaluationSections sorts stronger verdicts first within priority", () => {
  const requirements = [
    req({ id: "r1", priority: "required", name: "B" }),
    req({ id: "r2", priority: "required", name: "A" }),
    req({ id: "p1", priority: "preferred", name: "P" }),
  ];
  const evaluations = [
    {
      requirementId: "r1",
      status: "gap" as const,
      explanation: "x",
      evidence: [],
    },
    {
      requirementId: "r2",
      status: "demonstrated" as const,
      explanation: "y",
      evidence: [],
    },
    {
      requirementId: "p1",
      status: "transferable" as const,
      explanation: "z",
      evidence: [],
    },
  ];
  const sections = buildFitEvaluationSections(requirements, evaluations);
  assert.equal(sections.length, 2);
  assert.equal(sections[0].id, "required");
  assert.deepEqual(
    sections[0].rows.map((row) => row.requirement.id),
    ["r2", "r1"],
  );
  assert.equal(sections[1].id, "preferred");
});

test("verdictSortRank orders demonstrated before gap", () => {
  assert.ok(verdictSortRank("demonstrated") < verdictSortRank("gap"));
});

test("assertEvaluationCoverage detects missing rows", () => {
  const requirements = [req({ id: "a", priority: "required" })];
  const err = assertEvaluationCoverage(requirements, {
    overview: { headline: "h", summary: "s", keyStrengths: [] },
    evaluations: [],
    generatedAt: new Date().toISOString(),
  });
  assert.ok(err?.includes("Missing"));
});

test("computeFitMeter computes counts, metCount, and mustHave totals", () => {
  const requirements = [
    req({ id: "r1", priority: "required", importance: "high" }),
    req({ id: "r2", priority: "required", importance: "high" }),
    req({ id: "r3", priority: "required", importance: "medium" }),
    req({ id: "r4", priority: "preferred", importance: "high" }),
    req({ id: "r5", priority: "optional", importance: "low" }),
  ];
  const meter = computeFitMeter(
    { requirements },
    {
      evaluations: [
        { requirementId: "r1", status: "demonstrated", explanation: "ok", evidence: [] },
        { requirementId: "r2", status: "gap", explanation: "missing", evidence: [] },
        { requirementId: "r3", status: "transferable", explanation: "rel", evidence: [] },
        { requirementId: "r4", status: "not_established", explanation: "unk", evidence: [] },
        { requirementId: "r5", status: "demonstrated", explanation: "ok", evidence: [] },
      ],
    },
  );
  assert.deepEqual(meter.counts, {
    demonstrated: 2,
    transferable: 1,
    not_established: 1,
    gap: 1,
  });
  assert.equal(meter.totalCount, 5);
  assert.equal(meter.metCount, 3);
  assert.deepEqual(meter.mustHave, { met: 1, total: 2 });
});

test("buildDisplayRankedGroups respects displayRank and separates baseline", () => {
  const requirements = [
    req({ id: "a", priority: "required", importance: "high" }),
    req({ id: "b", priority: "required", importance: "high" }),
    req({ id: "c", priority: "required", importance: "low" }),
  ];
  const { groups, hasDisplayRanks } = buildDisplayRankedGroups(requirements, [
    { requirementId: "b", status: "gap", explanation: "gap", evidence: [], displayRank: 1, isBaseline: false },
    { requirementId: "a", status: "demonstrated", explanation: "ok", evidence: [], displayRank: 2, isBaseline: false },
    { requirementId: "c", status: "demonstrated", explanation: "git", evidence: [], displayRank: 3, isBaseline: true },
  ]);
  assert.equal(hasDisplayRanks, true);
  assert.equal(groups[0]?.id, "must_haves");
  assert.deepEqual(groups[0]?.rows.map((r) => r.requirement.id), ["b", "a"]);
  assert.equal(groups[1]?.id, "baseline");
  assert.deepEqual(groups[1]?.rows.map((r) => r.requirement.id), ["c"]);
});