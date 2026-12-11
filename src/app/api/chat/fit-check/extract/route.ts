import { NextResponse } from "next/server";
import {
  JD_EXTENSION_MIME_HINTS,
  JD_MAX_COMBINED_EXTRACT_CHARS,
  JD_MAX_FILE_BYTES,
  JD_MAX_FILES,
  JD_MAX_PASTE_CHARS,
  isAllowedJdExtension,
  jdExtensionFromFilename,
} from "@/lib/recruiter-jd-constants";
import {
  buildJdExtractRetryMessage,
  buildJdExtractUserMessage,
  JD_EXTRACT_SYSTEM_PROMPT,
} from "@/server/chat/jd-extract-system-prompt";
import {
  generateWithFallback,
  resolvePrimaryGeminiModel,
} from "@/server/chat/gemini-generate";
import {
  checkRateLimit,
  rateLimitUserMessage,
} from "@/server/chat/rate-limit";
import {
  combineJdSources,
  DocumentExtractError,
  extractTextFromUploadBuffer,
} from "@/server/knowledge/extract-document-text";
import {
  formatZodIssuesForRetry,
  parseJdExtractJson,
  type JdExtractResult,
  type JdValidationIssue,
} from "@/server/recruiter/jd-extract-schema";

export const runtime = "nodejs";

const REQUEST_TIMEOUT_MS = 45_000;
const JD_EXTRACT_MAX_ATTEMPTS = 2;
const EXTRACT_TOTAL_DEADLINE_MS =
  REQUEST_TIMEOUT_MS * JD_EXTRACT_MAX_ATTEMPTS + 5_000;
const LOG_PREFIX = "[api/chat/fit-check/extract]";

type ExtractSuccessBody = {
  extraction: JdExtractResult;
  sourceDocuments: Array<{
    filename: string;
    extension: string;
    charCount: number;
    warnings: string[];
  }>;
  warnings: string[];
};

function mimeAllowed(extension: string, mime: string): boolean {
  if (!mime || mime === "application/octet-stream") return true;
  const hints = JD_EXTENSION_MIME_HINTS[
    extension as keyof typeof JD_EXTENSION_MIME_HINTS
  ];
  if (!hints) return false;
  return hints.some((hint) => mime.startsWith(hint) || mime === hint);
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

function logUnhandledExtractError(error: unknown, context: string): void {
  if (process.env.NODE_ENV === "production") return;
  const base = {
    context,
    name: error instanceof Error ? error.name : typeof error,
    message: error instanceof Error ? error.message : String(error),
  };
  if (error instanceof Error && error.stack) {
    console.error(`${LOG_PREFIX} unhandled`, {
      ...base,
      stack: error.stack.split("\n").slice(0, 6),
    });
    return;
  }
  console.error(`${LOG_PREFIX} unhandled`, base);
}

async function readGeminiErrorBody(
  response: Response,
): Promise<Record<string, unknown> | string | null> {
  try {
    const text = await response.text();
    try {
      return JSON.parse(text) as Record<string, unknown>;
    } catch {
      return text.slice(0, 500);
    }
  } catch {
    return null;
  }
}

function logValidationFailure(
  attempt: number,
  raw: string,
  issues: JdValidationIssue[],
): void {
  if (process.env.NODE_ENV === "production") return;
  console.info(`${LOG_PREFIX} validation_failed`, {
    attempt: attempt + 1,
    attemptLabel: attempt === 0 ? "initial" : "retry",
    issueCount: issues.length,
    issues,
    rawLength: raw.length,
    raw,
  });
}

async function runJdExtractionLlm(
  combinedText: string,
  apiKey: string,
): Promise<
  | { ok: true; data: JdExtractResult }
  | {
      ok: false;
      code: string;
      error: string;
      status: number;
      debug?: {
        attempts: number;
        lastIssues: JdValidationIssue[];
        lastRaw: string;
      };
    }
> {
  let lastRaw = "";
  let lastIssues: JdValidationIssue[] = [];

  for (let attempt = 0; attempt < JD_EXTRACT_MAX_ATTEMPTS; attempt += 1) {
    const userText =
      attempt === 0
        ? buildJdExtractUserMessage(combinedText)
        : buildJdExtractRetryMessage({
            combinedJdText: combinedText,
            previousJson: lastRaw,
            validationFeedback: formatZodIssuesForRetry(lastIssues),
          });

    const requestBody = {
      systemInstruction: { parts: [{ text: JD_EXTRACT_SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text: userText }] }],
      generationConfig: {
        maxOutputTokens: 16_384,
        responseMimeType: "application/json",
        temperature: attempt === 0 ? 0.2 : 0.1,
      },
    };

    let generation = await generateWithFallback(requestBody, {
      apiKey,
      perAttemptTimeoutMs: REQUEST_TIMEOUT_MS,
      totalDeadlineMs: EXTRACT_TOTAL_DEADLINE_MS,
    });

    if (
      !generation.ok &&
      generation.statuses.some((status) => status === 503 || status === 404) &&
      !generation.modelsTried.includes("gemini-2.5-flash")
    ) {
      generation = await generateWithFallback(requestBody, {
        apiKey,
        primaryModel: "gemini-2.5-flash",
        fallbackModel: "gemini-2.5-flash-lite",
        perAttemptTimeoutMs: REQUEST_TIMEOUT_MS,
        totalDeadlineMs: EXTRACT_TOTAL_DEADLINE_MS,
      });
    }

    if (!generation.ok) {
      console.error(`${LOG_PREFIX} gemini_failed`, {
        attempt: attempt + 1,
        modelsTried: generation.modelsTried,
        statuses: generation.statuses,
        attempts: generation.attempts,
        latencyMs: generation.latencyMs,
      });
      const timedOut =
        generation.statuses.length > 0 &&
        generation.statuses.every((status) => status === -1);
      const rateLimited = generation.statuses.some((status) => status === 429);
      return {
        ok: false,
        code: timedOut
          ? "UPSTREAM_TIMEOUT"
          : rateLimited
            ? "RATE_LIMIT"
            : "UPSTREAM_UNAVAILABLE",
        error: timedOut
          ? "Upstream request timed out."
          : rateLimited
            ? "Rate limit exceeded."
            : "Upstream model unavailable.",
        status: timedOut ? 504 : rateLimited ? 429 : 503,
      };
    }

    let raw: string;
    try {
      raw = await readGeminiText(generation.response);
    } catch (error) {
      logUnhandledExtractError(error, "readGeminiText");
      if (process.env.NODE_ENV !== "production") {
        const body = await readGeminiErrorBody(generation.response);
        console.error(`${LOG_PREFIX} gemini_response_parse_failed`, {
          attempt: attempt + 1,
          status: generation.response.status,
          model: generation.model,
          body,
        });
      }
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

    const parsed = parseJdExtractJson(raw);
    if (parsed.ok) {
      if (process.env.NODE_ENV !== "production") {
        console.info(`${LOG_PREFIX} validation_ok`, {
          attempt: attempt + 1,
          attemptLabel: attempt === 0 ? "initial" : "retry",
        });
      }
      return { ok: true, data: parsed.data };
    }

    lastRaw = raw;
    lastIssues = parsed.issues;
    logValidationFailure(attempt, raw, parsed.issues);

    if (attempt === JD_EXTRACT_MAX_ATTEMPTS - 1) {
      const userError =
        process.env.NODE_ENV === "production"
          ? "Could not structure the job description. Please try again."
          : parsed.error;

      return {
        ok: false,
        code: "INVALID_MODEL_JSON",
        error: userError,
        status: 502,
        debug:
          process.env.NODE_ENV !== "production"
            ? {
                attempts: JD_EXTRACT_MAX_ATTEMPTS,
                lastIssues: parsed.issues,
                lastRaw: raw,
              }
            : undefined,
      };
    }
  }

  return {
    ok: false,
    code: "INVALID_MODEL_JSON",
    error: "Could not parse model output.",
    status: 502,
  };
}

export async function POST(request: Request) {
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

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid form data.", code: "BAD_REQUEST" },
      { status: 400 },
    );
  }

  const pastedRaw = formData.get("pastedText");
  const pastedText =
    typeof pastedRaw === "string" ? pastedRaw.slice(0, JD_MAX_PASTE_CHARS) : "";

  const fileEntries = formData.getAll("files").filter((entry): entry is File => entry instanceof File);
  if (fileEntries.length > JD_MAX_FILES) {
    return NextResponse.json(
      {
        error: `Upload at most ${JD_MAX_FILES} files at a time.`,
        code: "TOO_MANY_FILES",
      },
      { status: 400 },
    );
  }

  const extractionErrors: string[] = [];
  const documents = [];

  for (const file of fileEntries) {
    const filename = file.name?.trim() || "upload";
    const extension = jdExtensionFromFilename(filename);
    if (!isAllowedJdExtension(extension)) {
      extractionErrors.push(
        `${filename}: unsupported file type. Allowed: PDF, DOCX, DOC, TXT, XLSX, XLS, CSV.`,
      );
      continue;
    }
    if (file.size > JD_MAX_FILE_BYTES) {
      extractionErrors.push(
        `${filename}: file exceeds ${JD_MAX_FILE_BYTES / (1024 * 1024)} MB limit.`,
      );
      continue;
    }
    if (!mimeAllowed(extension, file.type)) {
      extractionErrors.push(`${filename}: file type does not match its extension.`);
      continue;
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    try {
      documents.push(
        await extractTextFromUploadBuffer(buffer, {
          filename,
          maxChars: 80_000,
        }),
      );
    } catch (error) {
      if (error instanceof DocumentExtractError) {
        extractionErrors.push(error.message);
      } else {
        extractionErrors.push(`${filename}: extraction failed.`);
      }
    }
  }

  if (documents.length === 0 && !pastedText.trim()) {
    return NextResponse.json(
      {
        error:
          extractionErrors[0] ??
          "Provide a job description by pasting text or uploading a document.",
        code: "NO_INPUT",
        extractionErrors,
      },
      { status: 400 },
    );
  }

  if (documents.length === 0 && pastedText.trim().length === 0) {
    return NextResponse.json(
      { error: "All uploads failed.", code: "EXTRACTION_FAILED", extractionErrors },
      { status: 400 },
    );
  }

  let combined: ReturnType<typeof combineJdSources>;
  try {
    combined = combineJdSources({
      pastedText,
      documents,
      maxCombinedChars: JD_MAX_COMBINED_EXTRACT_CHARS,
    });
  } catch (error) {
    const message =
      error instanceof DocumentExtractError
        ? error.message
        : "Could not combine job description input.";
    return NextResponse.json(
      { error: message, code: "NO_INPUT", extractionErrors },
      { status: 400 },
    );
  }

  const warnings = [...extractionErrors, ...combined.warnings];

  try {
    const llm = await runJdExtractionLlm(combined.combinedText, apiKey);
    if (!llm.ok) {
      return NextResponse.json(
        {
          error: llm.error,
          code: llm.code,
          extractionErrors,
          ...(llm.debug ? { debug: llm.debug } : {}),
        },
        { status: llm.status },
      );
    }

    const body: ExtractSuccessBody = {
      extraction: llm.data,
      sourceDocuments: combined.sourceDocuments,
      warnings,
    };

    if (process.env.NODE_ENV !== "production") {
      console.info(`${LOG_PREFIX} ok`, {
        model: resolvePrimaryGeminiModel(),
        requirements: llm.data.requirements.length,
        technicalSkillPresentation: llm.data.technicalSkillPresentation.length,
        warnings: warnings.length,
      });
    }

    return NextResponse.json(body);
  } catch (error) {
    logUnhandledExtractError(error, "POST");
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return NextResponse.json(
      {
        error: timedOut
          ? "Upstream request timed out."
          : "Upstream request failed.",
        code: timedOut ? "UPSTREAM_TIMEOUT" : "UPSTREAM_ERROR",
        extractionErrors,
      },
      { status: timedOut ? 504 : 503 },
    );
  }
}