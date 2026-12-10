import assert from "node:assert/strict";
import test from "node:test";
import type { ExpandedKnowledgeChunk } from "@/server/knowledge/knowledge-retrieval";
import { KnowledgeRetrievalError } from "@/server/knowledge/knowledge-retrieval";
import type { FitEvaluateRequest } from "@/server/recruiter/jd-extract-schema";
import {
  FIT_EVALUATION_MAX_ATTEMPTS,
  processFitEvaluationModelOutput,
  runFitEvaluation,
} from "./fit-evaluation-service";

const BASE_EXTRACTION: FitEvaluateRequest = {
  job: {
    title: "Frontend Engineer",
    company: "Acme",
    domain: null,
    seniority: null,
    summary: "Build UI.",
    experienceYears: null,
  },
  requirements: [
    {
      id: "req_react",
      originalText: "React",
      name: "React",
      category: "technical_skill",
      priority: "required",
      importance: "high",
      experienceYears: null,
      relationship: null,
      presentationGroupId: null,
      keywords: ["React"],
    },
    {
      id: "req_k8s",
      originalText: "Kubernetes",
      name: "Kubernetes",
      category: "technical_skill",
      priority: "required",
      importance: "high",
      experienceYears: null,
      relationship: null,
      presentationGroupId: null,
      keywords: ["Kubernetes"],
    },
  ],
};

const VALID_EVALUATION = {
  overview: {
    headline: "Partial overlap",
    summary: "React demonstrated; Kubernetes not established.",
    keyStrengths: [
      {
        title: "React delivery",
        explanation: "Used in projects.",
        requirementIds: ["req_react"],
      },
    ],
  },
  evaluations: [
    {
      requirementId: "req_react",
      status: "demonstrated",
      explanation: "React in portfolio projects.",
      evidence: ["Broot-Portfolio"],
    },
    {
      requirementId: "req_k8s",
      status: "not_established",
      explanation: "No Kubernetes evidence in context.",
      evidence: [],
    },
  ],
};

function mockChunk(id: string): ExpandedKnowledgeChunk {
  return {
    id,
    section: "Projects",
    content: `Content for ${id}`,
    chunkType: "project",
    projectName: "Demo",
    similarity: null,
    expanded: false,
  };
}

function geminiJsonResponse(body: unknown): Response {
  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: {
            parts: [{ text: JSON.stringify(body) }],
          },
        },
      ],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

test("processFitEvaluationModelOutput accepts valid multi-requirement JSON", () => {
  const result = processFitEvaluationModelOutput(
    JSON.stringify(VALID_EVALUATION),
    ["req_react", "req_k8s"],
    "2026-12-09T12:00:00.000Z",
  );
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.evaluation.generatedAt, "2026-12-09T12:00:00.000Z");
  assert.equal(result.evaluation.evaluations.length, 2);
});

test("processFitEvaluationModelOutput rejects invalid JSON", () => {
  const result = processFitEvaluationModelOutput(
    "not-json",
    ["req_react"],
    "2026-12-09T12:00:00.000Z",
  );
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.kind, "json");
});

test("processFitEvaluationModelOutput rejects missing requirement ids", () => {
  const incomplete = {
    ...VALID_EVALUATION,
    evaluations: [VALID_EVALUATION.evaluations[0]],
  };
  const result = processFitEvaluationModelOutput(
    JSON.stringify(incomplete),
    ["req_react", "req_k8s"],
    "2026-12-09T12:00:00.000Z",
  );
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.kind, "coverage");
  assert.match(result.error, /Missing evaluation/);
});

test("processFitEvaluationModelOutput rejects duplicate requirement ids", () => {
  const duplicate = {
    ...VALID_EVALUATION,
    evaluations: [
      VALID_EVALUATION.evaluations[0],
      VALID_EVALUATION.evaluations[0],
    ],
  };
  const result = processFitEvaluationModelOutput(
    JSON.stringify(duplicate),
    ["req_react"],
    "2026-12-09T12:00:00.000Z",
  );
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.error, /Duplicate/);
});

test("fit evaluate request with AND/OR requirements still maps to per-id coverage", () => {
  const andOrExtraction: FitEvaluateRequest = {
    job: BASE_EXTRACTION.job,
    requirements: [
      {
        ...BASE_EXTRACTION.requirements[0],
        id: "req_and",
        name: "React and Next.js",
        relationship: { type: "and", members: ["React", "Next.js"] },
      },
      {
        ...BASE_EXTRACTION.requirements[1],
        id: "req_or",
        name: "JavaScript or TypeScript",
        relationship: { type: "or", members: ["JavaScript", "TypeScript"] },
      },
    ],
  };

  const payload = {
    overview: {
      headline: "Mixed relationships",
      summary: "Per-requirement evaluation.",
      keyStrengths: [
        {
          title: "Full stack path",
          explanation: "React and Next shown.",
          requirementIds: ["req_and"],
        },
      ],
    },
    evaluations: [
      {
        requirementId: "req_and",
        status: "demonstrated",
        explanation: "Both shown.",
        evidence: ["portfolio"],
      },
      {
        requirementId: "req_or",
        status: "transferable",
        explanation: "TypeScript used.",
        evidence: ["TS projects"],
      },
    ],
  };

  const result = processFitEvaluationModelOutput(
    JSON.stringify(payload),
    ["req_and", "req_or"],
    "2026-12-09T12:00:00.000Z",
  );
  assert.equal(result.ok, true);
});

test("runFitEvaluation returns KNOWLEDGE_EMPTY when portfolio has no chunks", async () => {
  const result = await runFitEvaluation({
    apiKey: "test-key",
    extraction: BASE_EXTRACTION,
    fetchChunks: async () => [],
  });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.code, "KNOWLEDGE_EMPTY");
  assert.equal(result.status, 503);
});

test("runFitEvaluation returns KNOWLEDGE_UNAVAILABLE on database failure", async () => {
  const result = await runFitEvaluation({
    apiKey: "test-key",
    extraction: BASE_EXTRACTION,
    fetchChunks: async () => {
      throw new KnowledgeRetrievalError("Full portfolio fetch failed: 500");
    },
  });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.code, "KNOWLEDGE_UNAVAILABLE");
});

test("runFitEvaluation retries on coverage failure then succeeds", async () => {
  let calls = 0;
  const result = await runFitEvaluation({
    apiKey: "test-key",
    extraction: BASE_EXTRACTION,
    fetchChunks: async () => [mockChunk("c1")],
    generate: async () => {
      calls += 1;
      const body =
        calls === 1
          ? {
              ...VALID_EVALUATION,
              evaluations: [VALID_EVALUATION.evaluations[0]],
            }
          : VALID_EVALUATION;
      return {
        ok: true,
        model: "mock",
        response: geminiJsonResponse(body),
        attempts: 1,
        latencyMs: 1,
      };
    },
    now: () => new Date("2026-12-09T12:00:00.000Z"),
  });

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(calls, 2);
  assert.equal(result.evaluation.evaluations.length, 2);
});

test("runFitEvaluation fails after max attempts on persistent invalid output", async () => {
  const result = await runFitEvaluation({
    apiKey: "test-key",
    extraction: BASE_EXTRACTION,
    fetchChunks: async () => [mockChunk("c1")],
    generate: async () => ({
      ok: true,
      model: "mock",
      response: geminiJsonResponse({ overview: { headline: "x", summary: "y" } }),
      attempts: 1,
      latencyMs: 1,
    }),
  });

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.code, "INVALID_MODEL_OUTPUT");
  assert.ok(result.debug);
  assert.equal(result.debug?.attempts, FIT_EVALUATION_MAX_ATTEMPTS);
});

test("runFitEvaluation handles larger JD with many requirements", async () => {
  const requirementCount = 60;
  const requirements = Array.from({ length: requirementCount }, (_, index) => ({
    ...BASE_EXTRACTION.requirements[0],
    id: `req_${index}`,
    name: `Requirement ${index}`,
    keywords: [`skill-${index}`],
  }));

  const evaluations = requirements.map((req, index) => ({
    requirementId: req.id,
    status: index % 2 === 0 ? "demonstrated" : "gap",
    explanation: `Eval for ${req.id}`,
    evidence: index % 2 === 0 ? ["evidence"] : [],
  }));

  const result = await runFitEvaluation({
    apiKey: "test-key",
    extraction: { job: BASE_EXTRACTION.job, requirements },
    fetchChunks: async () => [mockChunk("c1"), mockChunk("c2")],
    generate: async () => ({
      ok: true,
      model: "mock",
      response: geminiJsonResponse({
        overview: {
          headline: "Large JD",
          summary: "Bulk evaluation.",
          keyStrengths: [],
        },
        evaluations,
      }),
      attempts: 1,
      latencyMs: 1,
    }),
    now: () => new Date("2026-12-09T12:00:00.000Z"),
  });

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.evaluation.evaluations.length, requirementCount);
});