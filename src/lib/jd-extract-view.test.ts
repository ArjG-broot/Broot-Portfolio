import assert from "node:assert/strict";
import test from "node:test";
import {
  additionalPreferredRequirements,
  computePreviewMetrics,
  engineeringCapabilityRequirements,
  highlightKeywordSpans,
  previewMetricTiles,
  softSkillRequirements,
} from "./jd-extract-view";
import type { JdExtractResult } from "@/server/recruiter/jd-extract-schema";

test("computePreviewMetrics counts individual requirements not presentation groups", () => {
  const data = {
    job: {
      title: "FE",
      summary: "s",
      experienceYears: "4+",
    },
    requirements: [
      {
        id: "a",
        originalText: "a",
        name: "a",
        category: "technical_skill",
        priority: "required",
        importance: "high",
        relationship: null,
        keywords: [],
      },
      {
        id: "b",
        originalText: "b",
        name: "b",
        category: "technical_skill",
        priority: "preferred",
        importance: "medium",
        relationship: null,
        keywords: [],
      },
      {
        id: "c",
        originalText: "c",
        name: "c",
        category: "education",
        priority: "required",
        importance: "high",
        relationship: null,
        keywords: [],
      },
    ],
    technicalSkillPresentation: [
      { id: "g", title: "Group", requirementIds: ["a", "b"] },
    ],
    sourceDocuments: [],
  } satisfies JdExtractResult;

  const metrics = computePreviewMetrics(data);
  assert.equal(metrics.totalRequirements, 3);
  assert.equal(metrics.educationCount, 1);
  assert.equal(metrics.experienceYears, "4+");
});

test("previewMetricTiles uses Education when present else JD-driven substitutes", () => {
  const withEducation = previewMetricTiles({
    job: { title: "Role", summary: "s", experienceYears: "4+", seniority: "Senior" },
    requirements: [
      {
        id: "e1",
        originalText: "Bachelor degree",
        name: "Degree",
        category: "education",
        priority: "required",
        importance: "high",
        relationship: null,
        keywords: [],
      },
      {
        id: "p1",
        originalText: "Docker",
        name: "Docker",
        category: "technical_skill",
        priority: "preferred",
        importance: "low",
        relationship: null,
        keywords: ["Docker"],
      },
    ],
    technicalSkillPresentation: [],
    sourceDocuments: [],
  });
  assert.ok(withEducation.some((t) => t.label === "Education"));
  assert.ok(withEducation.some((t) => t.label === "Preferred"));

  const noEducation = previewMetricTiles({
    job: { title: "Role", summary: "s", experienceYears: "4+", seniority: null },
    requirements: [
      {
        id: "r1",
        originalText: "Ship features",
        name: "Ship",
        category: "responsibility",
        priority: "required",
        importance: "high",
        relationship: null,
        keywords: [],
      },
    ],
    technicalSkillPresentation: [],
    sourceDocuments: [],
  });
  assert.equal(noEducation.some((t) => t.label === "Education"), false);
  assert.ok(noEducation.some((t) => t.label === "Responsibilities"));
});

test("preview section helpers partition engineering, soft skills, and preferred extras", () => {
  const requirements = [
    {
      id: "eng",
      originalText: "OOP",
      name: "OOP",
      category: "engineering_capability" as const,
      priority: "required" as const,
      importance: "high" as const,
      relationship: null,
      keywords: ["OOP"],
    },
    {
      id: "soft",
      originalText: "Teamwork",
      name: "Teamwork",
      category: "soft_skill" as const,
      priority: "required" as const,
      importance: "medium" as const,
      relationship: null,
      keywords: ["Teamwork"],
    },
    {
      id: "pref_exp",
      originalText: "Internship",
      name: "Internship",
      category: "experience" as const,
      priority: "preferred" as const,
      importance: "medium" as const,
      relationship: null,
      keywords: ["Internship"],
    },
    {
      id: "pref_tech",
      originalText: "Docker",
      name: "Docker",
      category: "technical_skill" as const,
      priority: "preferred" as const,
      importance: "low" as const,
      relationship: null,
      keywords: ["Docker"],
    },
  ];

  assert.equal(engineeringCapabilityRequirements(requirements).length, 1);
  assert.equal(softSkillRequirements(requirements).length, 1);
  const additional = additionalPreferredRequirements(requirements);
  assert.equal(additional.length, 1);
  assert.equal(additional[0]?.id, "pref_exp");
});

test("highlightKeywordSpans marks technologies without rewriting the sentence", () => {
  const sentence =
    "Develop responsive, user-friendly web applications using Angular and TypeScript.";
  const spans = highlightKeywordSpans(sentence, ["Angular", "TypeScript"]);
  const joined = spans.map((span) => span.text).join("");
  assert.equal(joined, sentence);
  assert.ok(spans.some((span) => span.highlight && span.text === "Angular"));
  assert.ok(spans.some((span) => span.highlight && span.text === "TypeScript"));
});