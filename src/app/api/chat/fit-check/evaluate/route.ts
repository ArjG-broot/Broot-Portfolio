import { NextResponse } from "next/server";
import {
  generateWithFallback,
  resolvePrimaryGeminiModel,
} from "@/server/chat/gemini-generate";
import {
  checkRateLimit,
  rateLimitUserMessage,
} from "@/server/chat/rate-limit";
import { formatZodValidationIssues } from "@/server/recruiter/fit-evaluation-schema";
import {
  FIT_EVALUATION_MAX_REQUIREMENTS,
  runFitEvaluation,
} from "@/server/recruiter/fit-evaluation-service";
import { fitEvaluateRequestSchema } from "@/server/recruiter/jd-extract-schema";

export const runtime = "nodejs";

const LOG_PREFIX = "[api/chat/fit-check/evaluate]";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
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

  if (isRecord(body) && ("portfolioContext" in body || "context" in body)) {
    return NextResponse.json(
      {
        error: "Client-supplied portfolio context is not allowed.",
        code: "INVALID_REQUEST",
      },
      { status: 400 },
    );
  }

  const parsed = fitEvaluateRequestSchema.safeParse(body);
  if (!parsed.success) {
    const issues = formatZodValidationIssues(parsed.error.issues);
    return NextResponse.json(
      {
        error: issues.map((issue) => `${issue.path}: ${issue.message}`).join("; "),
        code: "INVALID_REQUEST",
        issues,
      },
      { status: 400 },
    );
  }

  if (parsed.data.requirements.length > FIT_EVALUATION_MAX_REQUIREMENTS) {
    return NextResponse.json(
      {
        error: `At most ${FIT_EVALUATION_MAX_REQUIREMENTS} requirements are supported per evaluation.`,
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

  try {
    const result = await runFitEvaluation({
      apiKey,
      extraction: parsed.data,
      generate: generateWithFallback,
    });

    if (!result.ok) {
      if (process.env.NODE_ENV !== "production" && result.debug) {
        console.info(`${LOG_PREFIX} validation_failed`, result.debug);
      }

      const userError =
        result.code === "INVALID_MODEL_OUTPUT" &&
        process.env.NODE_ENV === "production"
          ? "Could not generate a valid fit evaluation. Please try again."
          : result.error;

      return NextResponse.json(
        {
          error: userError,
          code: result.code,
          ...(result.debug && process.env.NODE_ENV !== "production"
            ? { debug: result.debug }
            : {}),
        },
        { status: result.status },
      );
    }

    if (process.env.NODE_ENV !== "production") {
      console.info(`${LOG_PREFIX} ok`, {
        model: resolvePrimaryGeminiModel(),
        requirements: parsed.data.requirements.length,
        evaluations: result.evaluation.evaluations.length,
      });
    }

    return NextResponse.json({ evaluation: result.evaluation });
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