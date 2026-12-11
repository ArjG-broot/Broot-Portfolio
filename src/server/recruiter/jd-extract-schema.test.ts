import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeJdExtractPayload,
  normalizeRelationshipInput,
  parseJdExtractJson,
} from "./jd-extract-schema";

const SYFE_STYLE = JSON.stringify({
  job: {
    title: "Frontend Engineer",
    company: "Syfe",
    domain: "Fintech",
    seniority: "Mid-Senior",
    summary: "Build scalable customer-facing frontend at a wealth platform.",
    experienceYears: "4+",
  },
  requirements: [
    {
      id: "req_js_ts",
      originalText: "JavaScript (or TypeScript)",
      name: "JavaScript or TypeScript",
      category: "technical_skill",
      priority: "required",
      importance: "high",
      experienceYears: null,
      relationship: { type: "or", members: ["JavaScript", "TypeScript"] },
      presentationGroupId: "js_ts",
      retrievalQuery: "javascript typescript",
    },
    {
      id: "req_react_next",
      originalText: "React and Next.js",
      name: "React and Next.js",
      category: "technical_skill",
      priority: "required",
      importance: "high",
      experienceYears: null,
      relationship: { type: "and", members: ["React", "Next.js"] },
      presentationGroupId: "react_next",
      retrievalQuery: "react nextjs",
    },
    {
      id: "req_tailwind",
      originalText: "Tailwind CSS",
      name: "Tailwind CSS",
      category: "technical_skill",
      priority: "preferred",
      importance: "medium",
      relationship: null,
      presentationGroupId: "fe_eco",
      retrievalQuery: "tailwind",
    },
    {
      id: "req_shadcn",
      originalText: "Shadcn/ui",
      name: "Shadcn/ui",
      category: "technical_skill",
      priority: "preferred",
      importance: "medium",
      relationship: null,
      presentationGroupId: "fe_eco",
      retrievalQuery: "shadcn",
    },
    {
      id: "req_rq",
      originalText: "React Query",
      name: "React Query",
      category: "technical_skill",
      priority: "preferred",
      importance: "medium",
      relationship: null,
      presentationGroupId: "fe_eco",
      retrievalQuery: "react query",
    },
    {
      id: "req_mono",
      originalText: "Monorepos",
      name: "Monorepos",
      category: "technical_skill",
      priority: "preferred",
      importance: "medium",
      relationship: null,
      presentationGroupId: "fe_eco",
      retrievalQuery: "monorepo",
    },
    {
      id: "req_exp",
      originalText: "4+ years of professional experience",
      name: "4+ years professional experience",
      category: "experience",
      priority: "required",
      importance: "high",
      experienceYears: "4+",
      relationship: null,
      retrievalQuery: "years experience",
    },
    {
      id: "req_edu",
      originalText: "Bachelor's degree in CS",
      name: "Bachelor's degree in CS or related field",
      category: "education",
      priority: "required",
      importance: "high",
      relationship: null,
      retrievalQuery: "education degree",
    },
    {
      id: "resp_1",
      originalText: "Build features",
      name: "Build customer-facing features",
      category: "responsibility",
      priority: "required",
      importance: "high",
      relationship: null,
      retrievalQuery: "frontend features",
    },
    {
      id: "resp_2",
      originalText: "Collaborate",
      name: "Collaborate with product and design",
      category: "responsibility",
      priority: "required",
      importance: "medium",
      relationship: null,
      retrievalQuery: "collaboration",
    },
    {
      id: "resp_3",
      originalText: "Components",
      name: "Create reusable components",
      category: "responsibility",
      priority: "required",
      importance: "medium",
      relationship: null,
      retrievalQuery: "components",
    },
    {
      id: "resp_4",
      originalText: "Reviews",
      name: "Participate in code reviews",
      category: "responsibility",
      priority: "required",
      importance: "medium",
      relationship: null,
      retrievalQuery: "code review",
    },
    {
      id: "resp_5",
      originalText: "Performance",
      name: "Optimize frontend performance",
      category: "responsibility",
      priority: "required",
      importance: "medium",
      relationship: null,
      retrievalQuery: "performance",
    },
  ],
  technicalSkillPresentation: [
    {
      id: "js_ts",
      title: "JavaScript / TypeScript",
      requirementIds: ["req_js_ts"],
    },
    {
      id: "react_next",
      title: "React / Next.js",
      requirementIds: ["req_react_next"],
    },
    {
      id: "fe_eco",
      title: "Frontend Ecosystem",
      requirementIds: ["req_tailwind", "req_shadcn", "req_rq", "req_mono"],
    },
  ],
  sourceDocuments: [],
});

test("parseJdExtractJson validates Syfe-style flat requirements + presentation", () => {
  const parsed = parseJdExtractJson(SYFE_STYLE);
  assert.equal(parsed.ok, true, parsed.ok ? "" : parsed.error);
  if (!parsed.ok) return;

  assert.equal(parsed.data.job.experienceYears, "4+");
  assert.equal(parsed.data.requirements.length, 13);

  const eco = parsed.data.technicalSkillPresentation.find(
    (g) => g.id === "fe_eco",
  );
  assert.equal(eco?.requirementIds.length, 4);

  const tailwind = parsed.data.requirements.find(
    (r) => r.id === "req_tailwind",
  );
  assert.equal(tailwind?.relationship, null);

  const jsTs = parsed.data.requirements.find((r) => r.id === "req_js_ts");
  assert.equal(jsTs?.relationship?.type, "or");

  const reactNext = parsed.data.requirements.find(
    (r) => r.id === "req_react_next",
  );
  assert.equal(reactNext?.relationship?.type, "and");

  assert.equal(
    parsed.data.requirements.filter((r) => r.category === "responsibility")
      .length,
    5,
  );
});

test("normalizeRelationshipInput maps alternatives and rejects partial OR objects", () => {
  assert.deepEqual(
    normalizeRelationshipInput({
      type: "alternative",
      alternatives: ["JavaScript", "TypeScript"],
    }),
    { type: "or", members: ["JavaScript", "TypeScript"] },
  );
  assert.equal(normalizeRelationshipInput({ type: "or" }), null);
});

test("legacy requirementGroups migrates to requirements array", () => {
  const normalized = normalizeJdExtractPayload({
    job: { title: "T", summary: "S" },
    requirementGroups: [
      {
        id: "g1",
        title: "Group",
        requirements: [
          {
            id: "r1",
            originalText: "React",
            name: "React",
            category: "technical_skill",
            priority: "required",
            importance: "high",
            relationship: null,
            keywords: ["React"],
          },
        ],
      },
    ],
    ungroupedRequirements: [],
    sourceDocuments: [],
  }) as Record<string, unknown>;

  const reqs = normalized.requirements as unknown[];
  assert.equal(reqs.length, 1);
  assert.equal(normalized.requirementGroups, undefined);
});

test("parseJdExtractJson rejects malformed JSON", () => {
  const parsed = parseJdExtractJson("{ not-json");
  assert.equal(parsed.ok, false);
});

test("keywords default to [] and retrievalQuery is stripped", () => {
  const parsed = parseJdExtractJson(
    JSON.stringify({
      job: { title: "Engineer", summary: "Build products." },
      requirements: [
        {
          id: "r1",
          originalText:
            "Develop responsive web applications using Angular and TypeScript.",
          name: "Responsive Angular apps",
          category: "responsibility",
          priority: "required",
          importance: "high",
          relationship: null,
          keywords: ["Angular", "TypeScript", "Responsive Web Applications"],
        },
      ],
    }),
  );
  assert.equal(parsed.ok, true, parsed.ok ? "" : parsed.error);
  if (!parsed.ok) return;
  const req = parsed.data.requirements[0];
  assert.deepEqual(req?.keywords, [
    "Angular",
    "TypeScript",
    "Responsive Web Applications",
  ]);
  assert.equal("retrievalQuery" in (req as object), false);
  assert.match(req?.originalText ?? "", /Develop responsive/);
});
