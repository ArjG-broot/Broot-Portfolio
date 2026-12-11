import assert from "node:assert/strict";
import test from "node:test";
import {
  attachGeneratedAt,
  parseFitEvaluationJson,
  validateEvaluationCoverage,
} from "./fit-evaluation-schema";
import { fitEvaluateRequestSchema } from "./jd-extract-schema";

const SAMPLE = JSON.stringify({
  overview: {
    headline: "Strong frontend overlap with production React at NYX",
    summary: "Most core stack items are demonstrated in projects and internship work.",
    keyStrengths: [
      {
        title: "Production React",
        explanation: "Shipped React features during the NYX internship.",
        requirementIds: ["req_react"],
      },
    ],
  },
  evaluations: [
    {
      requirementId: "req_react",
      status: "demonstrated",
      explanation: "React used in NYX internship and portfolio projects.",
      evidence: ["NYX internship", "Broot-Portfolio"],
    },
    {
      requirementId: "req_k8s",
      status: "not_established",
      explanation: "Kubernetes is not documented in the portfolio context.",
      evidence: [],
    },
  ],
  generatedAt: "2026-12-09T12:00:00.000Z",
});

test("parseFitEvaluationJson validates evaluation response", () => {
  const parsed = parseFitEvaluationJson(SAMPLE);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.data.evaluations.length, 2);
});

test("validateEvaluationCoverage requires exact requirement id set", () => {
  const parsed = parseFitEvaluationJson(SAMPLE);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  assert.equal(
    validateEvaluationCoverage(parsed.data, ["req_react", "req_k8s"]),
    null,
  );
  assert.ok(
    validateEvaluationCoverage(parsed.data, ["req_react"]) !== null,
  );
});

test("attachGeneratedAt adds server timestamp to model output", () => {
  const parsed = parseFitEvaluationJson(SAMPLE);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const withTs = attachGeneratedAt(parsed.data, "2026-12-09T12:00:00.000Z");
  assert.equal(withTs.generatedAt, "2026-12-09T12:00:00.000Z");
});

test("validateEvaluationCoverage rejects unknown keyStrength requirementIds", () => {
  const parsed = parseFitEvaluationJson(SAMPLE);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const withBadStrength = {
    ...parsed.data,
    overview: {
      ...parsed.data.overview,
      keyStrengths: [
        {
          title: "Bad ref",
          explanation: "Unknown id",
          requirementIds: ["req_unknown"],
        },
      ],
    },
  };
  assert.match(
    validateEvaluationCoverage(withBadStrength, ["req_react", "req_k8s"]),
    /unknown requirementId/,
  );
});

test("fitEvaluateRequestSchema accepts job and requirements only", () => {
  const result = fitEvaluateRequestSchema.safeParse({
    job: {
      title: "Engineer",
      company: "Co",
      domain: null,
      seniority: null,
      summary: "Role summary",
      experienceYears: null,
    },
    requirements: [
      {
        id: "req_a",
        originalText: "React",
        name: "React",
        category: "technical_skill",
        priority: "required",
        importance: "high",
        experienceYears: null,
        relationship: { type: "or", members: ["React", "Vue"] },
        presentationGroupId: null,
        keywords: ["React"],
      },
    ],
  });
  assert.equal(result.success, true);
});