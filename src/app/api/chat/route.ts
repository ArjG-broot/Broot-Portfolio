import { NextResponse } from "next/server";
import {
  buildRagSystemInstruction,
  buildRetrievalQuery,
  buildStaticPortfolioInstruction,
  formatRetrievedContextBlock,
  type RetrievalChatMessage,
} from "@/server/chat/build-system-prompt";
import { generateWithFallback } from "@/server/chat/gemini-generate";
import {
  normalizeUserMessage,
  routeMessage,
} from "@/server/chat/intent-router";
import {
  checkRateLimit,
  rateLimitUserMessage,
  shouldRateLimitChatRequest,
} from "@/server/chat/rate-limit";
import {
  retrieveWithExpansion,
  summarizeChunksForLog,
  totalExpandedContextLength,
} from "@/server/knowledge/knowledge-retrieval";

const MAX_MESSAGES = 12;
const MAX_CONTENT_LENGTH = 2000;
const MAX_BODY_BYTES = 128 * 1024;
const REQUEST_TIMEOUT_MS = 25_000;

function declaredBodyTooLarge(request: Request): boolean {
  const header = request.headers.get("content-length");
  if (header === null) return false;

  const bytes = Number(header);
  return !Number.isSafeInteger(bytes) || bytes < 0 || bytes > MAX_BODY_BYTES;
}

type ChatRole = "user" | "assistant";

type ChatMessage = {
  role: ChatRole;
  content: string;
};

type GeminiPart = {
  text?: string;
};

type GeminiResponse = {
  candidates?: Array<{
    content?: {
      parts?: GeminiPart[];
    };
    finishReason?: string;
  }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseMessages(body: unknown): ChatMessage[] | string {
  if (!isRecord(body) || !Array.isArray(body.messages)) {
    return "Request body must be { messages: [{ role, content }] }.";
  }

  if (body.messages.length === 0) {
    return "messages must not be empty.";
  }

  if (body.messages.length > MAX_MESSAGES) {
    return `A request can include at most ${MAX_MESSAGES} messages.`;
  }

  const messages: ChatMessage[] = [];

  for (const item of body.messages) {
    if (!isRecord(item)) {
      return "Each message must be an object with role and content.";
    }

    if (item.role !== "user" && item.role !== "assistant") {
      return 'Each message role must be "user" or "assistant".';
    }

    if (typeof item.content !== "string") {
      return "Each message content must be a string.";
    }

    const content = item.content.trim();

    if (content.length === 0) {
      return "Message content must not be empty.";
    }

    if (content.length > MAX_CONTENT_LENGTH) {
      return `Each message must be at most ${MAX_CONTENT_LENGTH} characters.`;
    }

    messages.push({ role: item.role, content });
  }

  while (messages.length > 0 && messages[0].role !== "user") {
    messages.shift();
  }

  if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
    return "The latest message must be from the user.";
  }

  for (let index = 1; index < messages.length; index += 1) {
    if (messages[index].role === messages[index - 1].role) {
      return "Messages must alternate between user and assistant.";
    }
  }

  return messages;
}

function replyFromGemini(payload: GeminiResponse): string | null {
  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .map((part) => part.text?.trim() ?? "")
    .filter((part) => part.length > 0)
    .join("\n")
    .trim();

  return text.length > 0 ? text : null;
}

const SUGGESTIONS_BLOCK_RE =
  /\[\[SUGGESTIONS\]\]([\s\S]*?)(?:\[\[\/?SUGGESTIONS?\]\]|$)/i;

const FIT_CHECK_BLOCK_RE =
  /\[\[FIT_CHECK\]\]([\s\S]*?)(?:\[\[\/?FIT_CHECK\]\]|(?=\[\[SUGGESTIONS\]\])|$)/i;

const PROJECTS_BLOCK_RE =
  /\[\[PROJECTS\]\]([\s\S]*?)(?:\[\[\/?PROJECTS?\]\]|(?=\[\[SUGGESTIONS\]\])|$)/i;

function stripCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function extractJsonSlice(
  raw: string,
  openChar: "{" | "[",
  closeChar: "}" | "]",
): string {
  const cleaned = stripCodeFences(raw);
  const start = cleaned.indexOf(openChar);
  const end = cleaned.lastIndexOf(closeChar);
  if (start !== -1 && end > start) {
    return cleaned.slice(start, end + 1);
  }
  return cleaned;
}

export type FitCheckItem = {
  requirement: string;
  status: "match" | "pitch";
  note: string;
};

export type ProjectCardData = {
  icon: string;
  name: string;
  description: string;
  tags: string[];
  detailsUrl?: string;
  liveUrl?: string;
};

const KNOWN_PROJECT_LINKS: Record<
  string,
  { detailsUrl: string; liveUrl?: string }
> = {
  "broot-chess": {
    detailsUrl: "/project/Broot-Chess",
    liveUrl: "https://chess.arjbroot.com/",
  },
  "broot-portfolio": {
    detailsUrl: "/project/Broot-Portfolio",
    liveUrl: "https://arjbroot.com/",
  },
  "broot-todo": {
    detailsUrl: "/project/Broot-Todo",
    liveUrl: "https://todo.arjbroot.com/",
  },
};

export type ProjectOverviewPayload = {
  intro: string;
  projects: ProjectCardData[];
};

function extractProjectOverview(rawReply: string): {
  reply: string;
  projectOverview: ProjectOverviewPayload | null;
} {
  const match = rawReply.match(PROJECTS_BLOCK_RE);
  if (!match) {
    return { reply: rawReply.trim(), projectOverview: null };
  }

  const stripped = rawReply.replace(PROJECTS_BLOCK_RE, "").trim();
  const safeFallback =
    stripped ||
    "Arjit has built several full-stack and frontend projects—ask me about Broot-Chess, Broot-Portfolio, or Broot-Todo!";

  try {
    const jsonText = extractJsonSlice(match[1], "{", "}");
    const parsed: unknown = JSON.parse(jsonText);
    if (!isRecord(parsed) || !Array.isArray(parsed.projects)) {
      return { reply: safeFallback, projectOverview: null };
    }

    const projects: ProjectCardData[] = parsed.projects
      .filter((item): item is Record<string, unknown> => isRecord(item))
      .map((item) => {
        const name = typeof item.name === "string" ? item.name.trim() : "";
        const known = KNOWN_PROJECT_LINKS[name.toLowerCase()];
        const rawDetails =
          typeof item.detailsUrl === "string" ? item.detailsUrl.trim() : "";
        const rawLive =
          typeof item.liveUrl === "string" ? item.liveUrl.trim() : "";
        const detailsUrl = rawDetails.startsWith("/")
          ? rawDetails
          : known?.detailsUrl;
        const liveUrl = /^https?:\/\//i.test(rawLive)
          ? rawLive
          : known?.liveUrl;

        return {
          icon:
            typeof item.icon === "string" && item.icon.trim()
              ? item.icon.trim()
              : "📁",
          name,
          description:
            typeof item.description === "string" ? item.description.trim() : "",
          tags: Array.isArray(item.tags)
            ? item.tags
                .filter((t): t is string => typeof t === "string")
                .map((t) => t.trim())
                .filter((t) => t.length > 0)
                .slice(0, 4)
            : [],
          ...(detailsUrl ? { detailsUrl } : {}),
          ...(liveUrl ? { liveUrl } : {}),
        };
      })
      .filter((p) => p.name.length > 0 && p.description.length > 0);

    if (projects.length === 0) {
      return { reply: safeFallback, projectOverview: null };
    }

    const intro =
      typeof parsed.intro === "string" && parsed.intro.trim().length > 0
        ? parsed.intro.trim()
        : `Arjit has built ${projects.length} projects 🚀`;

    if (process.env.NODE_ENV !== "production") {
      for (const project of projects) {
        const words = project.description.split(/\s+/).filter(Boolean).length;
        if (words < 10 || words > 15) {
          console.warn(`${GEMINI_LOG_PREFIX} project_description_word_count`, {
            project: project.name,
            words,
          });
        }
      }
    }

    return {
      reply: stripped || intro,
      projectOverview: { intro, projects },
    };
  } catch (error) {
    console.warn(`${GEMINI_LOG_PREFIX} project_overview_parse_failed`, {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return { reply: safeFallback, projectOverview: null };
  }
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
  try {
    const parsed: unknown = JSON.parse(extractJsonSlice(match[1], "[", "]"));
    if (!Array.isArray(parsed)) {
      return { reply, fitCheck: [] };
    }

    const fitCheck: FitCheckItem[] = parsed
      .filter(
        (item): item is Record<string, unknown> =>
          typeof item === "object" && item !== null,
      )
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

function extractSuggestions(rawReply: string): {
  reply: string;
  suggestions: string[];
} {
  const match = rawReply.match(SUGGESTIONS_BLOCK_RE);
  if (!match) {
    return { reply: rawReply.trim(), suggestions: [] };
  }

  const reply = rawReply.replace(SUGGESTIONS_BLOCK_RE, "").trim();
  const suggestions = match[1]
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter((line) => line.length > 0 && line.length <= 100)
    .slice(0, 3);

  return { reply, suggestions };
}

const GEMINI_LOG_PREFIX = "[api/chat]";

function sanitizeProviderBody(body: string): string {
  return body
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED]")
    .replace(/x-goog-api-key["'\s:]+[^\s"']+/gi, "[REDACTED]")
    .slice(0, 500);
}

function geminiFailureKindFromError(error: unknown): "timeout" | "network" {
  if (error instanceof Error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      return "timeout";
    }
  }
  return "network";
}

function logGeminiFailure(
  kind: "timeout" | "network" | "non_2xx" | "parse" | "empty_reply",
  details: Record<string, string | number | boolean | undefined>,
) {
  console.error(`${GEMINI_LOG_PREFIX} gemini_failure`, { kind, ...details });
}

async function resolveSystemInstruction(
  messages: RetrievalChatMessage[],
): Promise<string> {
  const retrievalQuery = buildRetrievalQuery(messages);

  try {
    const chunks = await retrieveWithExpansion(retrievalQuery, {
      sourceId: "portfolio_knowledge",
    });

    if (chunks.length === 0) {
      return buildStaticPortfolioInstruction();
    }

    if (process.env.NODE_ENV !== "production") {
      console.info(`${GEMINI_LOG_PREFIX} retrieval`, {
        chunkCount: chunks.length,
        totalContextChars: totalExpandedContextLength(chunks),
        chunks: summarizeChunksForLog(chunks),
      });
    }

    return buildRagSystemInstruction(formatRetrievedContextBlock(chunks));
  } catch (error) {
    console.error(`${GEMINI_LOG_PREFIX} retrieval_failed`, {
      errorName: error instanceof Error ? error.name : "unknown",
      errorMessage:
        error instanceof Error ? error.message.slice(0, 300) : "unknown",
    });
    return buildStaticPortfolioInstruction();
  }
}

function formatFitContextBlock(body: unknown): string {
  if (!isRecord(body) || !isRecord(body.fitContext)) return "";
  const { evaluation, extraction } = body.fitContext;
  if (!isRecord(evaluation)) return "";

  const payload = {
    ...(isRecord(extraction)
      ? {
          job: extraction.job,
          requirements: extraction.requirements,
        }
      : {}),
    evaluation,
  };

  return [
    "",
    "Evaluated Role Fit Context (reference data for the recruiter's follow-up questions):",
    "<evaluated_jd_context>",
    JSON.stringify(payload),
    "</evaluated_jd_context>",
  ].join("\n");
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "production") {
    const { searchParams } = new URL(request.url);
    const simulated = searchParams.get("simulateError");
    if (simulated === "server") {
      return NextResponse.json(
        { error: "Simulated upstream server error.", code: "UPSTREAM_ERROR" },
        { status: 502 },
      );
    }
    if (simulated === "rate_limit") {
      return NextResponse.json(
        { error: "Simulated rate limit.", code: "RATE_LIMIT" },
        { status: 429, headers: { "Retry-After": "5" } },
      );
    }
    if (simulated === "timeout") {
      return NextResponse.json(
        { error: "Simulated upstream timeout.", code: "UPSTREAM_TIMEOUT" },
        { status: 504 },
      );
    }
    if (simulated === "empty") {
      return NextResponse.json(
        { error: "Simulated empty model reply.", code: "EMPTY_REPLY" },
        { status: 502 },
      );
    }
  }

  if (declaredBodyTooLarge(request)) {
    return NextResponse.json(
      { error: "Request body is too large.", code: "PAYLOAD_TOO_LARGE" },
      { status: 413 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON.", code: "INVALID_JSON" },
      { status: 400 },
    );
  }

  const messages = parseMessages(body);

  if (typeof messages === "string") {
    const status =
      messages === `A request can include at most ${MAX_MESSAGES} messages.`
        ? 413
        : 400;
    return NextResponse.json(
      {
        error: messages,
        code: status === 413 ? "PAYLOAD_TOO_LARGE" : "INVALID_REQUEST",
      },
      { status },
    );
  }

  const lastUserMessage = [...messages]
    .reverse()
    .find((message) => message.role === "user");
  const normalizedLastMessage = lastUserMessage
    ? normalizeUserMessage(lastUserMessage.content)
    : "";

  const routeDecision = routeMessage(messages);

  if (process.env.NODE_ENV !== "production") {
    console.info(`${GEMINI_LOG_PREFIX} intent_route`, {
      intent: routeDecision.intent,
      kind: routeDecision.kind,
      messageChars: normalizedLastMessage.length,
    });
  }

  if (routeDecision.kind === "canned") {
    return NextResponse.json({ reply: routeDecision.reply });
  }

  if (shouldRateLimitChatRequest(routeDecision.kind)) {
    const rateLimit = await checkRateLimit(request);

    if (!rateLimit.allowed) {
      const errorMessage = rateLimitUserMessage(rateLimit.reason);

      if (process.env.NODE_ENV !== "production") {
        console.info(`${GEMINI_LOG_PREFIX} rate_limit_block`, {
          reason: rateLimit.reason,
          remainingCount: rateLimit.remainingCount,
        });
      }

      return NextResponse.json(
        { error: errorMessage, code: "RATE_LIMIT" },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.max(1, rateLimit.retryAfterSeconds)),
          },
        },
      );
    }

  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    console.error(`${GEMINI_LOG_PREFIX} missing_api_key`);
    return NextResponse.json(
      { error: "Chat service is not configured.", code: "CONFIG_ERROR" },
      { status: 500 },
    );
  }

  const baseSystemInstruction =
    routeDecision.kind === "model_no_retrieval"
      ? buildRagSystemInstruction("")
      : await resolveSystemInstruction(messages);
  const fitContextBlock = formatFitContextBlock(body);
  const systemInstruction = fitContextBlock
    ? `${baseSystemInstruction}\n${fitContextBlock}`
    : baseSystemInstruction;

  const geminiRequestBody = {
    systemInstruction: {
      parts: [
        {
          text: systemInstruction,
        },
      ],
    },
    contents: messages.map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    })),
    generationConfig: {
      maxOutputTokens: 2048,
    },
  };

  try {
    const generation = await generateWithFallback(geminiRequestBody, {
      apiKey,
      perAttemptTimeoutMs: REQUEST_TIMEOUT_MS,
    });

    if (!generation.ok) {
      console.error(`${GEMINI_LOG_PREFIX} gemini_exhausted`, {
        modelsTried: generation.modelsTried,
        statuses: generation.statuses,
        attempts: generation.attempts,
        latencyMs: generation.latencyMs,
      });
      return NextResponse.json(
        { error: "Upstream model unavailable.", code: "UPSTREAM_UNAVAILABLE" },
        { status: 503 },
      );
    }

    const { response, model, attempts, latencyMs } = generation;

    let payload: GeminiResponse;

    try {
      payload = (await response.json()) as GeminiResponse;
    } catch (error) {
      console.error(`${GEMINI_LOG_PREFIX} upstream_parse_error`, {
        status: response.status,
        error,
      });
      logGeminiFailure("parse", {
        status: response.status,
        errorName: error instanceof Error ? error.name : "unknown",
        errorMessage:
          error instanceof Error ? error.message.slice(0, 200) : "unknown",
      });
      return NextResponse.json(
        { error: "Failed to parse upstream response.", code: "UPSTREAM_PARSE" },
        { status: 502 },
      );
    }

    const finishReason = payload.candidates?.[0]?.finishReason;
    const rawReply = replyFromGemini(payload);

    if (!rawReply) {
      logGeminiFailure("empty_reply", {
        status: response.status,
        candidateCount: payload.candidates?.length ?? 0,
        finishReason,
      });
      return NextResponse.json(
        { error: "Empty or blocked upstream response.", code: "EMPTY_REPLY" },
        { status: 502 },
      );
    }

    const { reply: withoutSuggestions, suggestions } =
      extractSuggestions(rawReply);
    const { reply: withoutFitCheck, fitCheck } =
      extractFitCheck(withoutSuggestions);
    const { reply, projectOverview } = extractProjectOverview(withoutFitCheck);

    if (!reply) {
      logGeminiFailure("empty_reply", {
        status: response.status,
        candidateCount: payload.candidates?.length ?? 0,
        finishReason,
      });
      return NextResponse.json(
        { error: "Empty or blocked upstream response.", code: "EMPTY_REPLY" },
        { status: 502 },
      );
    }

    if (process.env.NODE_ENV !== "production") {
      console.info(`${GEMINI_LOG_PREFIX} gemini_ok`, {
        model,
        attempts,
        latencyMs,
        messageCount: messages.length,
        finishReason,
        maxTokens: finishReason === "MAX_TOKENS",
      });
    }

    return NextResponse.json({
      reply,
      suggestions,
      fitCheck,
      projectOverview,
    });
  } catch (error) {
    const kind = geminiFailureKindFromError(error);
    console.error(`${GEMINI_LOG_PREFIX} upstream_exception`, { kind, error });
    logGeminiFailure(kind, {
      errorName: error instanceof Error ? error.name : "unknown",
      errorMessage:
        error instanceof Error ? error.message.slice(0, 200) : "unknown",
    });
    return NextResponse.json(
      {
        error:
          kind === "timeout"
            ? "Upstream request timed out."
            : "Upstream request failed.",
        code: kind === "timeout" ? "UPSTREAM_TIMEOUT" : "UPSTREAM_ERROR",
      },
      { status: kind === "timeout" ? 504 : 503 },
    );
  }
}
