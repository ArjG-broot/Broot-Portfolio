import type { FitEvaluateRequest } from "@/server/recruiter/jd-extract-schema";
import {
  buildFitEvaluationRetryUserMessage,
  buildFitEvaluationSystemInstruction,
  buildFitEvaluationUserMessage,
} from "@/server/chat/fit-evaluation-system-prompt";
import {
  generateWithFallback,
  type GenerateWithFallbackSuccess,
} from "@/server/chat/gemini-generate";
import { formatRetrievedContextBlock } from "@/server/chat/build-system-prompt";
import {
  fetchAllPortfolioKnowledgeChunks,
  KnowledgeRetrievalError,
} from "@/server/knowledge/knowledge-retrieval";
import {
  attachGeneratedAt,
  parseFitEvaluationJson,
  validateEvaluationCoverage,
  type FitEvaluationResponse,
  type FitValidationIssue,
} from "@/server/recruiter/fit-evaluation-schema";

export const FIT_EVALUATION_MAX_ATTEMPTS = 2;
export const FIT_EVALUATION_REQUEST_TIMEOUT_MS = 60_000;
export const FIT_EVALUATION_MAX_OUTPUT_TOKENS = 16_384;
export const FIT_EVALUATION_MAX_REQUIREMENTS = 80;

export type FitEvaluationProcessResult =
  | { ok: true; evaluation: FitEvaluationResponse }
  | {
      ok: false;
      kind: "json" | "coverage";
      error: string;
      issues: FitValidationIssue[];
    };

export function processFitEvaluationModelOutput(
  raw: string,
  requirementIds: string[],
  generatedAt: string,
): FitEvaluationProcessResult {
  const parsed = parseFitEvaluationJson(raw);
  if (!parsed.ok) {
    return {
      ok: false,
      kind: "json",
      error: parsed.error,
      issues: parsed.issues,
    };
  }

  const coverageError = validateEvaluationCoverage(parsed.data, requirementIds);
  if (coverageError) {
    return {
      ok: false,
      kind: "coverage",
      error: coverageError,
      issues: [
        {
          path: "evaluations",
          message: coverageError,
          code: "coverage",
        },
      ],
    };
  }

  return {
    ok: true,
    evaluation: attachGeneratedAt(parsed.data, generatedAt),
  };
}

export function formatEvaluationValidationFeedback(
  result: Exclude<FitEvaluationProcessResult, { ok: true }>,
): string {
  if (result.kind === "coverage") {
    return `- coverage: ${result.error}`;
  }
  return result.issues
    .map((issue) => `- ${issue.path}: ${issue.message}`)
    .join("\n");
}

async function readGeminiText(response: Response): Promise<string> {
  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return (payload.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text?.trim() ?? "")
    .filter((part) => part.length > 0)
    .join("\n")
    .trim();
}

export type RunFitEvaluationOptions = {
  apiKey: string;
  extraction: FitEvaluateRequest;
  fetchChunks?: typeof fetchAllPortfolioKnowledgeChunks;
  generate?: typeof generateWithFallback;
  now?: () => Date;
};

export type RunFitEvaluationResult =
  | { ok: true; evaluation: FitEvaluationResponse }
  | {
      ok: false;
      code:
        | "KNOWLEDGE_EMPTY"
        | "KNOWLEDGE_UNAVAILABLE"
        | "UPSTREAM_UNAVAILABLE"
        | "UPSTREAM_PARSE"
        | "EMPTY_REPLY"
        | "INVALID_MODEL_OUTPUT";
      error: string;
      status: number;
      debug?: {
        attempts: number;
        lastIssues: FitValidationIssue[];
        lastRaw: string;
      };
    };

export async function runFitEvaluation(
  options: RunFitEvaluationOptions,
): Promise<RunFitEvaluationResult> {
  const fetchChunks = options.fetchChunks ?? fetchAllPortfolioKnowledgeChunks;
  const generate = options.generate ?? generateWithFallback;
  const now = options.now ?? (() => new Date());

  let chunks;
  try {
    chunks = await fetchChunks({ sourceId: "portfolio_knowledge" });
  } catch (error) {
    if (error instanceof KnowledgeRetrievalError) {
      return {
        ok: false,
        code: "KNOWLEDGE_UNAVAILABLE",
        error: "Portfolio knowledge could not be loaded.",
        status: 503,
      };
    }
    throw error;
  }

  if (chunks.length === 0) {
    return {
      ok: false,
      code: "KNOWLEDGE_EMPTY",
      error: "Portfolio knowledge is empty.",
      status: 503,
    };
  }

  const portfolioBlock = formatRetrievedContextBlock(chunks);
  const systemInstruction = buildFitEvaluationSystemInstruction(portfolioBlock);
  const requirementIds = options.extraction.requirements.map((req) => req.id);

  let lastRaw = "";
  let lastProcess: Exclude<FitEvaluationProcessResult, { ok: true }> | null =
    null;

  for (let attempt = 0; attempt < FIT_EVALUATION_MAX_ATTEMPTS; attempt += 1) {
    const userText =
      attempt === 0 || !lastProcess
        ? buildFitEvaluationUserMessage(options.extraction)
        : buildFitEvaluationRetryUserMessage({
            extraction: options.extraction,
            previousJson: lastRaw,
            validationFeedback: formatEvaluationValidationFeedback(lastProcess),
          });

    const generation = await generate(
      {
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: userText }] }],
        generationConfig: {
          maxOutputTokens: FIT_EVALUATION_MAX_OUTPUT_TOKENS,
          responseMimeType: "application/json",
          temperature: attempt === 0 ? 0.2 : 0.1,
        },
      },
      {
        apiKey: options.apiKey,
        perAttemptTimeoutMs: FIT_EVALUATION_REQUEST_TIMEOUT_MS,
        totalDeadlineMs: FIT_EVALUATION_REQUEST_TIMEOUT_MS + 5_000,
      },
    );

    if (!generation.ok) {
      return {
        ok: false,
        code: "UPSTREAM_UNAVAILABLE",
        error: "Upstream model unavailable.",
        status: 503,
      };
    }

    let raw: string;
    try {
      raw = await readGeminiText(
        (generation as GenerateWithFallbackSuccess).response,
      );
    } catch {
      return {
        ok: false,
        code: "UPSTREAM_PARSE",
        error: "Failed to parse upstream response.",
        status: 502,
      };
    }

    if (!raw) {
      return {
        ok: false,
        code: "EMPTY_REPLY",
        error: "Empty or blocked upstream response.",
        status: 502,
      };
    }

    const generatedAt = now().toISOString();
    const processed = processFitEvaluationModelOutput(
      raw,
      requirementIds,
      generatedAt,
    );

    if (processed.ok) {
      return { ok: true, evaluation: processed.evaluation };
    }

    lastRaw = raw;
    lastProcess = processed;

    if (attempt === FIT_EVALUATION_MAX_ATTEMPTS - 1) {
      return {
        ok: false,
        code: "INVALID_MODEL_OUTPUT",
        error: processed.error,
        status: 502,
        debug: {
          attempts: FIT_EVALUATION_MAX_ATTEMPTS,
          lastIssues: processed.issues,
          lastRaw: raw,
        },
      };
    }
  }

  return {
    ok: false,
    code: "INVALID_MODEL_OUTPUT",
    error: "Could not validate model output.",
    status: 502,
  };
}