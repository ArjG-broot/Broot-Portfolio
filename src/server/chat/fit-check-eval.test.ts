import assert from "node:assert/strict";
import test from "node:test";
import { parseFitCheckBlock } from "@/server/chat/fit-check-eval";
import {
  FIT_CHECK_PROMPT,
  PROFILE_FACTS,
  finalize,
  parseRequirements,
  type FitModelPayload,
  type Req,
} from "@/server/chat/fit-check-system-prompt";

const SAMPLE = [
  "Senior Frontend Engineer — 4+ years experience.",
  "Mandatory:",
  "- 4+ years professional frontend experience.",
  "- 3+ years React experience.",
  "- TypeScript.",
  "- Jest and Cypress.",
  "Responsibilities:",
  "- Lead technical decisions.",
  "Preferred:",
  "- AWS.",
  "- Kubernetes.",
].join("\n");

test("parseRequirements drops headers, trailing periods, and duplicate year rows", () => {
  const { role, reqs } = parseRequirements(SAMPLE);

  assert.equal(role, "Senior Frontend Engineer");
  assert.equal(reqs.length, 7);
  assert.deepEqual(
    reqs.map((r) => r.text),
    [
      "4+ years professional frontend experience",
      "3+ years React experience",
      "TypeScript",
      "Jest and Cypress",
      "Lead technical decisions",
      "AWS",
      "Kubernetes",
    ],
  );
  assert.equal(
    reqs.find((r) => r.text === "AWS")?.priority,
    "preferred",
  );
  assert.equal(
    reqs.find((r) => r.text === "Kubernetes")?.priority,
    "preferred",
  );
  for (const req of reqs) {
    if (req.text !== "AWS" && req.text !== "Kubernetes") {
      assert.equal(req.priority, "required");
    }
    assert.doesNotMatch(req.text, /[:]$/);
    assert.doesNotMatch(req.text, /\.$/);
  }
  assert.equal(
    reqs.some((r) => /^mandatory$/i.test(r.text)),
    false,
  );
});

test("finalize scores in code and groups not-in-notes separately", () => {
  const reqs: Req[] = [
    { id: 1, text: "4+ years professional frontend experience", priority: "required", group: "General" },
    { id: 2, text: "React", priority: "required", group: "General" },
    { id: 3, text: "Kubernetes", priority: "preferred", group: "General" },
  ];
  const model: FitModelPayload = {
    summary: "A senior bar vs about 9 months professional. Strongest overlap is React at NYX.",
    results: [
      {
        id: 1,
        status: "gap",
        reason: "not_met",
        note: "About 9 months professional vs 4+ years asked.",
        evidence: [{ source: "NYX internship", fact: "October 2025 to June 2026" }],
      },
      {
        id: 2,
        status: "transferable",
        reason: "not_met",
        note: "About 9 months of professional React at NYX, plus personal projects.",
        evidence: [{ source: "NYX internship", fact: "Shipped React features" }],
      },
      {
        id: 3,
        status: "gap",
        reason: "not_in_notes",
        note: "Not in his notes.",
        evidence: [],
      },
    ],
    extraStrengths: ["Owns the Broot chatbot"],
    clarifications: ["Is the 4+ years bar firm?"],
  };

  const result = finalize(reqs, model);
  assert.equal(result.needsRetry, false);
  assert.equal(result.notMet.length, 1);
  assert.equal(result.related.length, 1);
  assert.equal(result.notInNotes.length, 1);
  assert.equal(result.notInNotes[0]?.text, "Kubernetes");
  assert.equal(result.score, Math.round(((2 * 0 + 2 * 0.35 + 1 * 0) / 5) * 100));
  assert.match(result.notMet[0]?.note ?? "", /about 9 months/i);
  assert.doesNotMatch(result.summary, /pitch/i);
});

test("finalize retries when a requirement is missing from the model", () => {
  const reqs: Req[] = [
    { id: 1, text: "React", priority: "required", group: "General" },
    { id: 2, text: "Go", priority: "required", group: "General" },
  ];
  const result = finalize(reqs, {
    summary: "Partial.",
    results: [
      {
        id: 1,
        status: "match",
        reason: "met",
        note: "Used React at NYX.",
        evidence: [],
      },
    ],
    extraStrengths: [],
    clarifications: [],
  });
  assert.equal(result.needsRetry, true);
  assert.equal(result.notInNotes[0]?.missingFromModel, true);
});

test("prompt forbids inventing tenure and copying raw notes", () => {
  assert.match(PROFILE_FACTS, /about 9 months/i);
  assert.match(FIT_CHECK_PROMPT, /Never add project time/i);
  assert.match(FIT_CHECK_PROMPT, /Never copy raw note text/i);
  assert.match(FIT_CHECK_PROMPT, /"transferable"/);
  assert.doesNotMatch(FIT_CHECK_PROMPT, /"pitch"/);
});

test("parser keeps the new statuses and legacy pitch for main chat", () => {
  const raw = [
    "Summary.",
    "[[FIT_CHECK]]",
    JSON.stringify([
      {
        requirement: "React",
        status: "partial",
        priority: "required",
        evidence: "project",
        note: "Project only.",
      },
      { requirement: "Mentorship", status: "pitch", note: "Related ownership." },
    ]),
    "[[/FIT_CHECK]]",
  ].join("\n");

  const parsed = parseFitCheckBlock(raw);
  assert.equal(parsed.fitCheck[0]?.status, "partial");
  assert.equal(parsed.fitCheck[1]?.status, "pitch");
  assert.equal(parsed.reply, "Summary.");
});
