import { NextResponse } from "next/server";
import {
  buildFitCheckRagSystemInstruction,
  buildFitCheckStaticInstruction,
  formatRetrievedContextBlock,
} from "@/server/chat/build-system-prompt";
import {
  generateWithFallback,
  resolvePrimaryGeminiModel,
} from "@/server/chat/gemini-generate";
import {
  checkRateLimit,
  rateLimitUserMessage,
} from "@/server/chat/rate-limit";
import {
  retrieveWithExpansion,
  summarizeChunksForLog,
  totalExpandedContextLength,
} from "@/server/knowledge/knowledge-retrieval";

const MAX_REQUIREMENTS_LENGTH = 2000;
const REQUEST_TIMEOUT_MS = 25_000;
const LOG_PREFIX = "[api/chat/fit-check]";

const FIT_CHECK_BLOCK_RE =
  /\[\[FIT_CHECK\]\]([\s\S]*?)(?:\[\[\/?FIT_CHECK\]\]|$)/i;

type FitCheckItem = {
  requirement: string;
  status: "match" | "pitch";
  note: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function stripCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function extractFitCheck(rawReply: string): {
  reply: string;
  fitCheck: FitCheckItem[];
} {
  const match = rawReply.match(FIT_CHECK_BLOCK_RE);
  if (!match) {
    return { reply: rawReply.trim(), fitCheck: [] };
  }

  const reply = rawReply.replace(FIT_CHECK_BLOCK_RE, "").trim();
  const cleaned = stripCodeFences(match[1]);
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  const jsonText =
    start !== -1 && end > start ? cleaned.slice(start, end + 1) : cleaned;

  try {
    const parsed: unknown = JSON.parse(jsonText);
    if (!Array.isArray(parsed)) {
      return { reply, fitCheck: [] };
    }

    const fitCheck: FitCheckItem[] = parsed
      .filter((item): item is Record<string, unknown> => isRecord(item))
      .map((item) => ({
        requirement:
          typeof item.requirement === "string" ? item.requirement.trim() : "",
        status: (item.status === "match" ? "match" : "pitch") as
          | "match"
          | "pitch",
        note: typeof item.note === "string" ? item.note.trim() : "",
      }))
      .filter((item) => item.requirement.length > 0 && item.note.length > 0);

    return { reply, fitCheck };
  } catch {
    return { reply, fitCheck: [] };
  }
}

function logFitCheckRetrieval(meta: Record<string, unknown>): void {
  if (process.env.NODE_ENV === "production") return;
  console.info(`${LOG_PREFIX} retrieval`, meta);
}

async function resolveFitInstruction(requirements: string): Promise<string> {
  try {
    const chunks = await retrieveWithExpansion(requirements, {
      sourceId: "portfolio_knowledge",
    });

    if (chunks.length === 0) {
      logFitCheckRetrieval({ source: "static_fallback", chunkCount: 0 });
      return buildFitCheckStaticInstruction();
    }

    const retrievedContextBlock = formatRetrievedContextBlock(chunks);
    logFitCheckRetrieval({
      source: "rag",
      chunkCount: chunks.length,
      totalContextChars: totalExpandedContextLength(chunks),
      chunks: summarizeChunksForLog(chunks),
    });

    return buildFitCheckRagSystemInstruction(retrievedContextBlock);
  } catch (error) {
    console.error(`${LOG_PREFIX} retrieval_failed`, {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    logFitCheckRetrieval({ source: "static_fallback_error", chunkCount: 0 });
    return buildFitCheckStaticInstruction();
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON.", code: "INVALID_JSON" },
      { status: 400 },
    );
  }

  const requirements =
    isRecord(body) && typeof body.requirements === "string"
      ? body.requirements.trim()
      : "";

  if (requirements.length === 0) {
    return NextResponse.json(
      { error: "requirements must be a non-empty string.", code: "INVALID_REQUEST" },
      { status: 400 },
    );
  }

  if (requirements.length > MAX_REQUIREMENTS_LENGTH) {
    return NextResponse.json(
      {
        error: `requirements must be at most ${MAX_REQUIREMENTS_LENGTH} characters.`,
        code: "PAYLOAD_TOO_LARGE",
      },
      { status: 413 },
    );
  }

  const rateLimit = await checkRateLimit(request);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: rateLimitUserMessage(rateLimit.reason), code: "RATE_LIMIT" },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.max(1, rateLimit.retryAfterSeconds)),
        },
      },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Chat service is not configured.", code: "CONFIG_ERROR" },
      { status: 500 },
    );
  }

  const systemInstruction = await resolveFitInstruction(requirements);
  const userText = [
    "Check Arjit against these job requirements or keywords.",
    "Score every item. Do not invent experience.",
    "",
    requirements,
  ].join("\n");

  try {
    const generation = await generateWithFallback(
      {
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: userText }] }],
        generationConfig: { maxOutputTokens: 2048 },
      },
      { apiKey, perAttemptTimeoutMs: REQUEST_TIMEOUT_MS },
    );

    if (!generation.ok) {
      return NextResponse.json(
        { error: "Upstream model unavailable.", code: "UPSTREAM_UNAVAILABLE" },
        { status: 503 },
      );
    }

    const payload = (await generation.response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawReply = (payload.candidates?.[0]?.content?.parts ?? [])
      .map((part) => part.text?.trim() ?? "")
      .filter((part) => part.length > 0)
      .join("\n")
      .trim();

    if (!rawReply) {
      return NextResponse.json(
        { error: "Empty or blocked upstream response.", code: "EMPTY_REPLY" },
        { status: 502 },
      );
    }

    const { reply, fitCheck } = extractFitCheck(rawReply);
    if (!reply) {
      return NextResponse.json(
        { error: "Empty or blocked upstream response.", code: "EMPTY_REPLY" },
        { status: 502 },
      );
    }

    if (process.env.NODE_ENV !== "production") {
      console.info(`${LOG_PREFIX} ok`, {
        model: resolvePrimaryGeminiModel(),
        fitItems: fitCheck.length,
      });
    }

    return NextResponse.json({ reply, fitCheck });
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return NextResponse.json(
      {
        error: timedOut
          ? "Upstream request timed out."
          : "Upstream request failed.",
        code: timedOut ? "UPSTREAM_TIMEOUT" : "UPSTREAM_ERROR",
      },
      { status: timedOut ? 504 : 503 },
    );
  }
}
