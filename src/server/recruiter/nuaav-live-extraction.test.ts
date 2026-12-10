import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  buildJdExtractUserMessage,
  JD_EXTRACT_SYSTEM_PROMPT,
} from "@/server/chat/jd-extract-system-prompt";
import { generateWithFallback } from "@/server/chat/gemini-generate";
import {
  NUAAV_JD_TEXT,
  NUAAV_PREFERRED_KEYWORD_TOPICS,
} from "@/server/recruiter/fixtures/nuaav-senior-ai-fullstack.fixture";
import { parseJdExtractJson } from "./jd-extract-schema";

const EXTRACT_TIMEOUT_MS = 90_000;

function loadLocalGeminiKey(): string | undefined {
  if (process.env.GEMINI_API_KEY?.trim()) return process.env.GEMINI_API_KEY.trim();
  try {
    const text = readFileSync(path.join(process.cwd(), ".env.local"), "utf8");
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*GEMINI_API_KEY\s*=\s*(.*)$/);
      if (match?.[1]) return match[1].trim().replace(/^["']|["']$/g, "");
    }
  } catch {
    return undefined;
  }
  return undefined;
}

async function readGeminiText(response: Response): Promise<string> {
  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return (payload.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text?.trim() ?? "")
    .filter(Boolean)
    .join("\n")
    .trim();
}

const apiKey = loadLocalGeminiKey();

test(
  "live single-pass Nuaav extraction",
  { skip: !apiKey, timeout: EXTRACT_TIMEOUT_MS },
  async () => {
    assert.ok(apiKey);
    const generation = await generateWithFallback(
      {
        systemInstruction: { parts: [{ text: JD_EXTRACT_SYSTEM_PROMPT }] },
        contents: [
          {
            role: "user",
            parts: [{ text: buildJdExtractUserMessage(NUAAV_JD_TEXT) }],
          },
        ],
        generationConfig: {
          maxOutputTokens: 16_384,
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      },
      {
        apiKey,
        perAttemptTimeoutMs: 60_000,
        totalDeadlineMs: EXTRACT_TIMEOUT_MS,
      },
    );
    assert.equal(generation.ok, true, "Gemini call failed");
    if (!generation.ok) return;

    const raw = await readGeminiText(generation.response);
    const parsed = parseJdExtractJson(raw);
    assert.equal(parsed.ok, true, parsed.ok ? "" : parsed.error);
    if (!parsed.ok) return;

    const { requirements, job } = parsed.data;
    const blob = requirements
      .flatMap((req) => [req.originalText, req.name, ...req.keywords])
      .join(" ")
      .toLowerCase();

    const responsibilities = requirements.filter(
      (req) => req.category === "responsibility",
    );
    assert.ok(
      responsibilities.length >= 8,
      `expected >=8 responsibilities, got ${responsibilities.length}`,
    );
    assert.ok(blob.includes("4+"));

    const preferred = requirements.filter((req) => req.priority === "preferred");
    assert.ok(preferred.length >= 8, `preferred count ${preferred.length}`);
    assert.ok(preferred.length <= 16, `preferred count ${preferred.length}`);
    assert.ok(
      preferred.every((req) => req.originalText.trim().split(/\s+/).length >= 2),
    );

    const prefBlob = preferred
      .flatMap((req) => [req.originalText, ...req.keywords])
      .join(" ")
      .toLowerCase();
    for (const topic of NUAAV_PREFERRED_KEYWORD_TOPICS) {
      assert.ok(
        prefBlob.includes(topic.toLowerCase()),
        `missing preferred topic: ${topic}`,
      );
    }

    assert.ok(
      requirements.some((req) => req.relationship?.type === "and"),
      "expected AND relationship",
    );
    assert.ok(
      requirements.some(
        (req) =>
          req.relationship?.type === "or" &&
          req.relationship.members.some((m) => /python|node|aws|azure/i.test(m)),
      ),
      "expected OR relationship",
    );

    assert.equal(new Set(requirements.map((req) => req.id)).size, requirements.length);
    assert.ok(job.title.length > 0);
    assert.equal("retrievalQuery" in (requirements[0] as object), false);
  },
);