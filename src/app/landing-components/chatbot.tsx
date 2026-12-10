"use client";

import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import TextareaAutosize from "react-textarea-autosize";
import { SlantFace } from "./hero_action";
import { RecruiterFitEvaluationReport } from "./recruiter-fit-evaluation-report";
import { RecruiterJdInput } from "./recruiter-jd-input";
import { RecruiterJdPreview } from "./recruiter-jd-preview";
import type { JdExtractEditableState } from "./recruiter-jd-types";
import type { FitEvaluationResponse } from "@/server/recruiter/fit-evaluation-schema";
import {
  LuArrowRight,
  LuArrowUp,
  LuCheck,
  LuClipboardCheck,
  LuExternalLink,
  LuMessageCircle,
  LuRotateCcw,
  LuRotateCw,
  LuSparkles,
  LuX,
} from "react-icons/lu";

type ChatRole = "user" | "assistant" | "error";

type ChatErrorKind =
  | "offline"
  | "timeout"
  | "rate_limit"
  | "server"
  | "client"
  | "empty"
  | "unknown";

const CHAT_ERROR_COPY: Record<ChatErrorKind, string> = {
  offline: "Looks like you're offline. I'll be here when you're back.",
  timeout: "That's taking longer than expected. Want to try again?",
  rate_limit: "Lots of people are chatting right now. Give me a few seconds.",
  server: "Hmm, I lost connection for a moment. Want to try that again?",
  client: "Something went wrong with that request. Try again?",
  empty: "I didn't manage to come up with a reply. Try again?",
  unknown: "Something went wrong on my end. Try again?",
};

const CLIENT_TIMEOUT_MS = 25_000;
const JD_EXTRACT_CLIENT_TIMEOUT_MS = 105_000;
const JD_EVALUATE_CLIENT_TIMEOUT_MS = 125_000;
const SILENT_RETRY_DELAY_MS = 1_500;
const SILENT_RETRY_STATUSES = new Set([502, 503, 504]);

function classifyChatError(input: {
  error?: unknown;
  status?: number;
  empty?: boolean;
}): ChatErrorKind {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return "offline";
  }

  if (input.error !== undefined) {
    if (
      input.error instanceof Error &&
      (input.error.name === "AbortError" || input.error.name === "TimeoutError")
    ) {
      return "timeout";
    }
    if (
      input.error instanceof TypeError ||
      (input.error instanceof Error &&
        /failed to fetch|networkerror|network request failed|load failed/i.test(
          input.error.message,
        ))
    ) {
      return "offline";
    }
  }

  if (input.status === 408) return "timeout";
  if (input.status === 429) return "rate_limit";
  if (input.status !== undefined && input.status >= 500 && input.status < 600) {
    return "server";
  }
  if (input.status !== undefined && input.status >= 400 && input.status < 500) {
    return "client";
  }
  if (input.empty) return "empty";

  return "unknown";
}

type SendWithRetryResult =
  | {
      ok: true;
      data: {
        reply: string;
        suggestions: string[];
        fitCheck: FitCheckItem[];
        projectOverview?: ProjectOverviewPayload;
      };
    }
  | {
      ok: false;
      kind: ChatErrorKind;
      retryAfterSeconds?: number;
    };

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function sendWithRetry(
  requestMessages: { role: "user" | "assistant"; content: string }[],
  request?: { path?: string; body?: unknown },
): Promise<SendWithRetryResult> {
  const simulateParam =
    process.env.NODE_ENV !== "production" && typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("simulateError")
      : null;

  if (simulateParam === "offline") {
    return { ok: false, kind: "offline" };
  }

  const basePath = request?.path ?? "/api/chat";
  const endpoint = simulateParam
    ? `${basePath}?simulateError=${encodeURIComponent(simulateParam)}`
    : basePath;

  const attemptOnce = async (): Promise<{
    result: SendWithRetryResult;
    status?: number;
  }> => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return { result: { ok: false, kind: "offline" } };
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      CLIENT_TIMEOUT_MS,
    );

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request?.body ?? { messages: requestMessages }),
        signal: controller.signal,
      });

      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const retryHeader = response.headers.get("Retry-After");
        const parsedRetry = retryHeader ? Number(retryHeader) : NaN;
        const kind = classifyChatError({ status: response.status });
        return {
          status: response.status,
          result: {
            ok: false,
            kind,
            retryAfterSeconds:
              Number.isFinite(parsedRetry) && parsedRetry > 0
                ? Math.ceil(parsedRetry)
                : kind === "rate_limit"
                  ? 5
                  : undefined,
          },
        };
      }

      const reply =
        payload &&
        typeof payload === "object" &&
        "reply" in payload &&
        typeof payload.reply === "string"
          ? payload.reply.trim()
          : "";

      if (reply.length === 0) {
        return {
          status: response.status,
          result: { ok: false, kind: classifyChatError({ empty: true }) },
        };
      }

      const suggestions =
        payload &&
        typeof payload === "object" &&
        "suggestions" in payload &&
        Array.isArray(payload.suggestions)
          ? payload.suggestions
              .filter((item): item is string => typeof item === "string")
              .map((item) => item.trim())
              .filter((item) => item.length > 0)
              .slice(0, 3)
          : [];

      const fitCheck =
        payload &&
        typeof payload === "object" &&
        "fitCheck" in payload &&
        Array.isArray(payload.fitCheck)
          ? payload.fitCheck
              .filter(
                (item): item is Record<string, unknown> =>
                  typeof item === "object" && item !== null,
              )
              .map((item) => ({
                requirement:
                  typeof item.requirement === "string"
                    ? item.requirement.trim()
                    : "",
                status: (item.status === "match" ? "match" : "pitch") as
                  | "match"
                  | "pitch",
                note: typeof item.note === "string" ? item.note.trim() : "",
              }))
              .filter(
                (item) => item.requirement.length > 0 && item.note.length > 0,
              )
          : [];

      const rawOverview =
        payload &&
        typeof payload === "object" &&
        "projectOverview" in payload &&
        typeof payload.projectOverview === "object" &&
        payload.projectOverview !== null
          ? (payload.projectOverview as Record<string, unknown>)
          : null;

      const projectOverview: ProjectOverviewPayload | undefined =
        rawOverview && Array.isArray(rawOverview.projects)
          ? {
              intro:
                typeof rawOverview.intro === "string"
                  ? rawOverview.intro.trim()
                  : "",
              projects: rawOverview.projects
                .filter(
                  (item): item is Record<string, unknown> =>
                    typeof item === "object" && item !== null,
                )
                .map((item) => ({
                  icon: typeof item.icon === "string" ? item.icon.trim() : "📁",
                  name: typeof item.name === "string" ? item.name.trim() : "",
                  description:
                    typeof item.description === "string"
                      ? item.description.trim()
                      : "",
                  tags: Array.isArray(item.tags)
                    ? item.tags
                        .filter((t): t is string => typeof t === "string")
                        .map((t) => t.trim())
                        .filter((t) => t.length > 0)
                        .slice(0, 4)
                    : [],
                  detailsUrl:
                    typeof item.detailsUrl === "string" &&
                    item.detailsUrl.trim().startsWith("/")
                      ? item.detailsUrl.trim()
                      : undefined,
                  liveUrl:
                    typeof item.liveUrl === "string" &&
                    /^https?:\/\//i.test(item.liveUrl.trim())
                      ? item.liveUrl.trim()
                      : undefined,
                }))
                .filter((p) => p.name.length > 0 && p.description.length > 0),
            }
          : undefined;

      return {
        status: response.status,
        result: {
          ok: true,
          data: {
            reply,
            suggestions,
            fitCheck,
            projectOverview:
              projectOverview && projectOverview.projects.length > 0
                ? projectOverview
                : undefined,
          },
        },
      };
    } catch (error) {
      return {
        result: { ok: false, kind: classifyChatError({ error }) },
      };
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const first = await attemptOnce();
  if (first.result.ok) return first.result;

  const shouldSilentRetry =
    first.result.kind === "timeout" ||
    (first.status !== undefined && SILENT_RETRY_STATUSES.has(first.status));

  if (!shouldSilentRetry) {
    return first.result;
  }

  await sleep(SILENT_RETRY_DELAY_MS);
  const second = await attemptOnce();
  return second.result;
}

function ErrorBubble({
  kind,
  onRetry,
  disabled,
  cooldown = 0,
  isOffline = false,
}: {
  kind: ChatErrorKind;
  onRetry: () => void;
  disabled?: boolean;
  cooldown?: number;
  isOffline?: boolean;
}) {
  const isBlocked =
    Boolean(disabled) ||
    (kind === "rate_limit" && cooldown > 0) ||
    (kind === "offline" && isOffline);

  return (
    <div
      role="alert"
      className="min-w-0 max-w-[85%] break-words text-sm leading-relaxed text-amber-950 dark:text-amber-100"
    >
      <p className="flex items-start gap-2">
        <span aria-hidden="true" className="shrink-0 text-xl">
          ⚠️
        </span>
        <span className="text-lg">{CHAT_ERROR_COPY[kind]}</span>
      </p>
      <div className="mt-2.5">
        <button
          type="button"
          disabled={isBlocked}
          onClick={onRetry}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/15 px-3 py-1.5 font-mono text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-500/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 disabled:cursor-not-allowed disabled:opacity-50 dark:text-amber-100"
        >
          <LuRotateCw className="size-3.5" aria-hidden="true" />
          {kind === "rate_limit" && cooldown > 0
            ? `Try again (${cooldown}s)`
            : "Try again"}
        </button>
      </div>
    </div>
  );
}

type FitCheckItem = {
  requirement: string;
  status: "match" | "pitch";
  note: string;
};

type FitBucket = "matched" | "partial" | "missing";

const SKILL_CATEGORY_RULES: { category: string; pattern: RegExp }[] = [
  {
    category: "Frontend",
    pattern:
      /\b(react|next\.?js|typescript|javascript|tailwind|css|html|ui|ux|frontend|gsap|responsive|state|redux)\b/i,
  },
  {
    category: "Backend",
    pattern:
      /\b(node\.?js|express|api|rest|graphql|backend|server|auth|oauth|websocket|socket\.?io)\b/i,
  },
  {
    category: "Database",
    pattern:
      /\b(postgres|postgresql|prisma|mongo|mongodb|sql|database|db|supabase|redis)\b/i,
  },
  {
    category: "AI / LLM",
    pattern: /\b(ai|llm|gemini|rag|embedding|prompt|openai|claude|chatbot)\b/i,
  },
  {
    category: "DevOps",
    pattern:
      /\b(docker|ci\/?cd|deploy|aws|vercel|git|cloud|devops|linux|kubernetes)\b/i,
  },
  {
    category: "Problem Solving",
    pattern:
      /\b(leetcode|dsa|algorithm|data\s+structure|problem|experience|year|month|ownership|testing|debug)\b/i,
  },
];

function classifyFitBucket(item: FitCheckItem): FitBucket {
  if (item.status === "match") return "matched";
  const isPreferred =
    /\b(preferred|nice[\s-]to[\s-]have|bonus|optional)\b/i.test(
      `${item.requirement} ${item.note}`,
    );
  const isExplicitlyMissing =
    /\b(hasn't used|has not used|no direct experience|no experience|not in (?:my )?notes|haven't used|have not used|not documented)\b/i.test(
      item.note,
    );
  if (isExplicitlyMissing && !isPreferred) {
    return "missing";
  }
  return "partial";
}

function categorizeRequirement(requirement: string): string {
  for (const rule of SKILL_CATEGORY_RULES) {
    if (rule.pattern.test(requirement)) {
      return rule.category;
    }
  }
  return "General";
}

function FitCheckSummary({ items }: { items: FitCheckItem[] }) {
  if (items.length === 0) return null;

  let matched = 0;
  let partial = 0;
  let missing = 0;

  const categoryMap = new Map<
    string,
    { matched: number; partial: number; missing: number; total: number }
  >();

  for (const item of items) {
    const bucket = classifyFitBucket(item);
    if (bucket === "matched") matched += 1;
    else if (bucket === "partial") partial += 1;
    else missing += 1;

    const category = categorizeRequirement(item.requirement);
    const entry = categoryMap.get(category) ?? {
      matched: 0,
      partial: 0,
      missing: 0,
      total: 0,
    };
    entry[bucket] += 1;
    entry.total += 1;
    categoryMap.set(category, entry);
  }

  const total = items.length;
  const overallPct = Math.round(((matched + partial * 0.5) / total) * 100);

  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - overallPct / 100);

  const donutRadius = 32;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const matchedLen = (matched / total) * donutCircumference;
  const partialLen = (partial / total) * donutCircumference;
  const missingLen = (missing / total) * donutCircumference;

  return (
    <div className="space-y-3 pl-9.5 pt-2">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* 1. Overall assessment */}
        <div className="rounded-xl border border-zinc-700/70 bg-zinc-800/80 p-4">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-zinc-400">
            Overall Assessment (Est.)
          </p>
          <div className="mt-3 flex items-center gap-4">
            <div className="relative flex size-20 shrink-0 items-center justify-center">
              <svg
                className="size-20 -rotate-90"
                viewBox="0 0 80 80"
                aria-hidden="true"
              >
                <circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  className="text-zinc-700"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className={
                    overallPct >= 70
                      ? "text-emerald-400"
                      : overallPct >= 40
                        ? "text-amber-400"
                        : "text-zinc-400"
                  }
                />
              </svg>
              <span className="absolute font-mono text-base font-bold text-zinc-100">
                {overallPct}%
              </span>
            </div>

            <div className="min-w-0 space-y-1.5 text-sm">
              <p className="text-zinc-200">
                <span className="font-bold text-emerald-400">{matched}</span>{" "}
                Matched
              </p>
              <p className="text-zinc-200">
                <span className="font-bold text-amber-300">{partial}</span>{" "}
                Partial
              </p>
              <p className="text-zinc-200">
                <span className="font-bold text-zinc-400">{missing}</span>{" "}
                Missing
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-zinc-400">
            Estimated from evaluated items · Not a hiring probability
          </p>
        </div>

        {/* 2. Requirement distribution */}
        <div className="rounded-xl border border-zinc-700/70 bg-zinc-800/80 p-4">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-zinc-400">
            Requirement Distribution
          </p>
          <div className="mt-3 flex items-center gap-4">
            <svg
              className="size-20 shrink-0 -rotate-90"
              viewBox="0 0 80 80"
              aria-hidden="true"
            >
              <circle
                cx="40"
                cy="40"
                r={donutRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                className="text-zinc-700"
              />
              {matched > 0 ? (
                <circle
                  cx="40"
                  cy="40"
                  r={donutRadius}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="8"
                  strokeDasharray={`${matchedLen} ${donutCircumference}`}
                  strokeDashoffset={0}
                />
              ) : null}
              {partial > 0 ? (
                <circle
                  cx="40"
                  cy="40"
                  r={donutRadius}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="8"
                  strokeDasharray={`${partialLen} ${donutCircumference}`}
                  strokeDashoffset={-matchedLen}
                />
              ) : null}
              {missing > 0 ? (
                <circle
                  cx="40"
                  cy="40"
                  r={donutRadius}
                  fill="none"
                  stroke="#ef4444"
                  strokeOpacity="0.7"
                  strokeWidth="8"
                  strokeDasharray={`${missingLen} ${donutCircumference}`}
                  strokeDashoffset={-(matchedLen + partialLen)}
                />
              ) : null}
            </svg>

            <div className="min-w-0 space-y-2 text-sm">
              <div className="flex items-center gap-2 text-zinc-200">
                <span className="size-2.5 rounded-full bg-emerald-400" />
                <span>Matched: {matched}</span>
              </div>
              <div className="flex items-center gap-2 text-zinc-200">
                <span className="size-2.5 rounded-full bg-amber-400" />
                <span>Partial: {partial}</span>
              </div>
              <div className="flex items-center gap-2 text-zinc-200">
                <span className="size-2.5 rounded-full bg-red-400/80" />
                <span>Missing: {missing}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

type ProjectCardData = {
  icon: string;
  name: string;
  description: string;
  tags: string[];
  detailsUrl?: string;
  liveUrl?: string;
};

type ProjectOverviewPayload = {
  intro: string;
  projects: ProjectCardData[];
};

type ChatMessage = {
  role: ChatRole;
  content: string;
  apiContent?: string;
  suggestions?: string[];
  fitCheck?: FitCheckItem[];
  projectOverview?: ProjectOverviewPayload;
  errorKind?: ChatErrorKind;
};

function TagChip({ label }: { label: string }) {
  return (
    <span className="pointer-events-none inline-flex select-none items-center rounded-full bg-white/[0.06] px-2.5 py-0.5 font-mono text-xs font-medium text-zinc-300">
      {label}
    </span>
  );
}

function ProjectCard({
  project,
  onNavigate,
}: {
  project: ProjectCardData;
  onNavigate?: (href: string) => void;
}) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      const words = project.description
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      if (words < 10 || words > 15) {
        console.warn(
          `[Chatbot] Project "${project.name}" description has ${words} words (expected 10-15).`,
        );
      }
    }
  }, [project.name, project.description]);

  return (
    <div className="flex flex-col rounded-2xl bg-zinc-800/80 p-4">
      <div className="flex items-center gap-2">
        <h4 className="text-lg font-bold tracking-tight text-zinc-100">
          {project.name}
        </h4>
      </div>
      <p className="mt-1.5 text-base leading-relaxed text-zinc-300">
        {project.description}
      </p>

      <div className="flex justify-between w-full">
        <div className="flex justify-between gap-2 items-end">
          {project.tags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 py-0.5">
              {project.tags.slice(0, 4).map((tag) => (
                <TagChip key={tag} label={tag} />
              ))}
            </div>
          ) : null}
        </div>
        {project.detailsUrl || project.liveUrl ? (
          <div className="flex flex-wrap items-center gap-2">
            {project.liveUrl ? (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group block shrink-0 cursor-pointer duration-200 hover:drop-shadow-[0_0_16px_rgb(228_228_231_/_0.45)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-200"
              >
                <SlantFace
                  side="left"
                  size="compact"
                  icon={
                    <LuExternalLink
                      className="size-3.5 md:size-4"
                      strokeWidth={2.25}
                      aria-hidden="true"
                    />
                  }
                  label="Live"
                  bgClass="bg-zinc-200"
                  textClass="text-zinc-900"
                />
              </a>
            ) : null}
            {project.detailsUrl ? (
              <a
                href={project.detailsUrl}
                onClick={(event) => {
                  if (onNavigate && project.detailsUrl) {
                    event.preventDefault();
                    onNavigate(project.detailsUrl);
                  }
                }}
                className="group block shrink-0 cursor-pointer duration-200 hover:drop-shadow-[0_0_18px_rgb(220_38_38_/_0.65)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-200"
              >
                <SlantFace
                  side="right"
                  size="compact"
                  icon={
                    <LuArrowRight
                      className="size-3.5 md:size-4"
                      strokeWidth={2.25}
                      aria-hidden="true"
                    />
                  }
                  label="View project"
                  bgClass="bg-red-700"
                  textClass="text-white"
                />
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

const MAX_CONTENT_LENGTH = 2000;
const MAX_MESSAGES = 12;
const QUICK_PROMPTS = [
  "Tell me about his NYX internship",
  "What is Arjit's tech stack?",
  "What projects Arjit has worked on?",
] as const;

type ChatHomePanel = "chat" | "fit";

const CHAT_HOME_TABS: {
  id: ChatHomePanel;
  label: string;
  shortLabel: string;
  side: "left" | "right";
  Icon: typeof LuMessageCircle;
}[] = [
  {
    id: "chat",
    label: "Chat",
    shortLabel: "Chat",
    side: "left",
    Icon: LuMessageCircle,
  },
  {
    id: "fit",
    label: "JD Analyzer",
    shortLabel: "JD",
    side: "right",
    Icon: LuClipboardCheck,
  },
];

const CHAT_HEADER_SUBTITLE = "Ask about Arjit's work, projects, and more.";

function renderInlineFormatting(
  text: string,
  onNavigate?: (href: string) => void,
): ReactNode[] {
  const tokens = text.split(
    /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g,
  );
  return tokens.map((token, idx) => {
    const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      const isExternal = /^https?:\/\//i.test(href);
      if (isExternal) {
        return (
          <a
            key={idx}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-red-400 underline decoration-red-500/50 underline-offset-4 transition-colors hover:text-red-300"
          >
            {label}
          </a>
        );
      }
      return (
        <a
          key={idx}
          href={href}
          onClick={(event) => {
            if (onNavigate) {
              event.preventDefault();
              onNavigate(href);
            }
          }}
          className="font-semibold text-red-400 underline decoration-red-500/50 underline-offset-4 transition-colors hover:text-red-300"
        >
          {label}
        </a>
      );
    }
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={idx} className="text-lg font-bold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-sm text-red-300"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      return (
        <em key={idx} className="italic text-zinc-100">
          {token.slice(1, -1)}
        </em>
      );
    }
    return <Fragment key={idx}>{token}</Fragment>;
  });
}

function sanitizeAssistantText(content: string): string {
  return content
    .replace(
      /\[\[(?:PROJECTS|FIT_CHECK|SUGGESTIONS)\]\][\s\S]*?(?:\[\[\/?(?:PROJECTS|FIT_CHECK|SUGGESTIONS)\??\]\]|$)/gi,
      "",
    )
    .replace(/\[\[\/?(?:PROJECTS|FIT_CHECK|SUGGESTIONS)\??\]\]/gi, "")
    .trim();
}

function renderFormattedMessage(
  content: string,
  onNavigate?: (href: string) => void,
): ReactNode {
  const lines = sanitizeAssistantText(content).split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let listItems: { ordered: boolean; text: string }[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    const ListTag = isOrdered ? "ol" : "ul";
    blocks.push(
      <ListTag
        key={`list-${keyPrefix}`}
        className={`my-1.5 space-y-1.5 pl-5 text-lg leading-[2] tracking-wide text-zinc-200 ${
          isOrdered ? "list-decimal" : "list-disc marker:text-red-400"
        }`}
      >
        {listItems.map((item, i) => (
          <li key={i}>{renderInlineFormatting(item.text, onNavigate)}</li>
        ))}
      </ListTag>,
    );
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(index);
      return;
    }

    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      flushList(index);
      blocks.push(
        <h4
          key={`h-${index}`}
          className="mt-4 text-lg font-bold text-white first:mt-0"
        >
          {renderInlineFormatting(headingMatch[1], onNavigate)}
        </h4>,
      );
      return;
    }

    const headingWithDescMatch = line.match(
      /^(?:[-*•]\s+)?\*\*([^*]+)\*\*\s*[:–—-]\s+(.+)$/,
    );
    if (headingWithDescMatch) {
      flushList(index);
      blocks.push(
        <div key={`hd-${index}`} className="mt-4 first:mt-0">
          <h4 className="text-lg font-bold text-white">
            {headingWithDescMatch[1].trim()}
          </h4>
          <p className="mt-1 text-lg leading-[1.8] tracking-wide text-zinc-200">
            {renderInlineFormatting(headingWithDescMatch[2], onNavigate)}
          </p>
        </div>,
      );
      return;
    }

    const standaloneHeadingMatch = line.match(/^(?:[-*•]\s+)?\*\*([^*]+)\*\*$/);
    if (standaloneHeadingMatch) {
      flushList(index);
      blocks.push(
        <h4
          key={`sh-${index}`}
          className="mt-4 text-lg font-bold text-white first:mt-0"
        >
          {standaloneHeadingMatch[1].trim()}
        </h4>,
      );
      return;
    }

    const unorderedMatch = line.match(/^[-*•]\s+(.+)$/);
    if (unorderedMatch) {
      if (listItems.length > 0 && listItems[0].ordered) flushList(index);
      listItems.push({ ordered: false, text: unorderedMatch[1] });
      return;
    }

    const orderedMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) flushList(index);
      listItems.push({ ordered: true, text: orderedMatch[1] });
      return;
    }

    flushList(index);
    blocks.push(
      <p
        key={`p-${index}`}
        className="text-lg leading-[2] tracking-wide text-zinc-200"
      >
        {renderInlineFormatting(line, onNavigate)}
      </p>,
    );
  });

  flushList(lines.length);
  return <div className="space-y-2">{blocks}</div>;
}

function FitEvaluationLoader() {
  return (
    <div
      className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-zinc-700/50 bg-zinc-950/35 px-4 py-8"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="flex items-center gap-1.5" aria-hidden="true">
        <span
          className="size-2 rounded-full bg-red-400/80 animate-bounce"
          style={{ animationDelay: "0ms" }}
        />
        <span
          className="size-2 rounded-full bg-red-400/80 animate-bounce"
          style={{ animationDelay: "150ms" }}
        />
        <span
          className="size-2 rounded-full bg-red-400/80 animate-bounce"
          style={{ animationDelay: "300ms" }}
        />
      </span>
      <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-zinc-300">
        Evaluating fit against portfolio…
      </p>
    </div>
  );
}

export default function Chatbot() {
  const router = useRouter();
  const titleId = useId();
  const subtitleId = useId();
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [draft, setDraft] = useState("");
  const [fitJdStage, setFitJdStage] = useState<"input" | "preview">("input");
  const [jdExtractExpanded, setJdExtractExpanded] = useState(true);
  const [fitExtractLoading, setFitExtractLoading] = useState(false);
  const [fitExtractError, setFitExtractError] = useState<string | null>(null);
  const [fitEvalLoading, setFitEvalLoading] = useState(false);
  const [fitEvalError, setFitEvalError] = useState<string | null>(null);
  const [fitEvaluation, setFitEvaluation] =
    useState<FitEvaluationResponse | null>(null);
  const [fitLastFailed, setFitLastFailed] = useState(false);
  const [fitExtracted, setFitExtracted] =
    useState<JdExtractEditableState | null>(null);
  const [homePanel, setHomePanel] = useState<ChatHomePanel>("chat");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [fitFollowUpMessages, setFitFollowUpMessages] = useState<ChatMessage[]>(
    [],
  );
  const [loading, setLoading] = useState(false);
  const [fitFollowUpLoading, setFitFollowUpLoading] = useState(false);
  const [retryCooldown, setRetryCooldown] = useState(0);
  const [isOffline, setIsOffline] = useState(false);
  const [typingIndex, setTypingIndex] = useState<number | null>(null);
  const [typedLength, setTypedLength] = useState(0);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const chatPanelRef = useRef<HTMLDivElement>(null);
  const fitPanelRef = useRef<HTMLDivElement>(null);
  const fitToastRef = useRef<HTMLDivElement>(null);
  const homePanelReadyRef = useRef(false);
  const wasOpen = useRef(false);
  const sendingRef = useRef(false);
  const lastUserPayloadRef = useRef<{
    mode: "chat" | "fit" | "fit_followup";
    rawContent: string;
    visibleContent: string;
  } | null>(null);
  const lastJdPayloadRef = useRef<{
    pastedText: string;
    files: File[];
  } | null>(null);
  const fitEvalSendingRef = useRef(false);

  function invalidateFitEvaluation() {
    setFitEvaluation(null);
    setFitEvalError(null);
    setFitFollowUpMessages([]);
    setJdExtractExpanded(true);
  }

  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      if (!loading) {
        const rafId = window.requestAnimationFrame(() => {
          inputRef.current?.focus();
        });
        return () => window.cancelAnimationFrame(rafId);
      }
      return;
    }

    if (wasOpen.current) {
      launcherRef.current?.focus();
    }
  }, [open, loading]);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > window.innerHeight * 0.85);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const backdrop = backdropRef.current;
    if (!dialog) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const ctx = gsap.context(() => {
      if (reduced) {
        if (backdrop) gsap.set(backdrop, { opacity: 1 });
        gsap.set(dialog, { opacity: 1, y: 0, scale: 1 });
        return;
      }

      if (backdrop) {
        gsap.fromTo(
          backdrop,
          { opacity: 0 },
          { opacity: 1, duration: 0.45, ease: "power2.out" },
        );
      }

      gsap.fromTo(
        dialog,
        {
          opacity: 0,
          y: 200,
          scale: 0.9,
          transformOrigin: "center center",
        },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.8,
          ease: "power3.out",
        },
      );
    });

    return () => ctx.revert();
  }, [open]);

  useEffect(() => {
    if (!open) {
      homePanelReadyRef.current = false;
      return;
    }

    const chatPanel = chatPanelRef.current;
    const fitPanel = fitPanelRef.current;
    if (!chatPanel || !fitPanel) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const showChat = homePanel === "chat";
    const showEl = showChat ? chatPanel : fitPanel;
    const hideEl = showChat ? fitPanel : chatPanel;

    if (!homePanelReadyRef.current) {
      homePanelReadyRef.current = true;
      gsap.set(chatPanel, {
        opacity: showChat ? 1 : 0,
        y: 0,
        visibility: showChat ? "visible" : "hidden",
        pointerEvents: showChat ? "auto" : "none",
      });
      gsap.set(fitPanel, {
        opacity: showChat ? 0 : 1,
        y: 0,
        visibility: showChat ? "hidden" : "visible",
        pointerEvents: showChat ? "none" : "auto",
      });
      return;
    }

    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set(showEl, {
          opacity: 1,
          y: 0,
          visibility: "visible",
          pointerEvents: "auto",
        });
        gsap.set(hideEl, {
          opacity: 0,
          y: 0,
          visibility: "hidden",
          pointerEvents: "none",
        });
        return;
      }

      const tl = gsap.timeline();
      tl.to(hideEl, {
        opacity: 0,
        y: -12,
        duration: 0.22,
        ease: "power2.in",
      })
        .set(hideEl, { visibility: "hidden", pointerEvents: "none" })
        .set(showEl, { visibility: "visible", pointerEvents: "auto" })
        .fromTo(
          showEl,
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, duration: 0.38, ease: "power3.out" },
          "-=0.04",
        );
    });

    return () => ctx.revert();
  }, [homePanel, open]);

  useEffect(() => {
    if (retryCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setRetryCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [retryCooldown]);

  useEffect(() => {
    const syncNetwork = () => {
      const offline =
        typeof navigator !== "undefined" && navigator.onLine === false;
      setIsOffline(offline);
    };

    syncNetwork();
    window.addEventListener("offline", syncNetwork);
    window.addEventListener("online", syncNetwork);
    return () => {
      window.removeEventListener("offline", syncNetwork);
      window.removeEventListener("online", syncNetwork);
    };
  }, []);

  useEffect(() => {
    if (!fitExtractError) return;
    const toast = fitToastRef.current;
    if (
      toast &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      gsap.fromTo(
        toast,
        { opacity: 0, x: 28, scale: 0.96 },
        { opacity: 1, x: 0, scale: 1, duration: 0.32, ease: "power3.out" },
      );
    }
    const timer = window.setTimeout(() => setFitExtractError(null), 4500);
    return () => window.clearTimeout(timer);
  }, [fitExtractError]);

  useEffect(() => {
    if (homePanel !== "fit") return;
    const panel = fitPanelRef.current;
    if (!panel) return;
    panel.scrollTop = 0;
  }, [homePanel, fitJdStage, fitExtracted, fitEvaluation]);

  useEffect(() => {
    if (fitEvaluation) {
      setJdExtractExpanded(false);
    }
  }, [fitEvaluation]);

  useEffect(() => {
    if (fitEvalLoading) {
      setJdExtractExpanded(false);
    }
  }, [fitEvalLoading]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    list.scrollTop = list.scrollHeight;
  }, [messages, loading, open, typedLength]);

  useEffect(() => {
    if (typingIndex === null) return;
    const target = messages[typingIndex];
    if (!target || target.role !== "assistant") {
      setTypingIndex(null);
      return;
    }

    const total = target.content.length;
    if (
      total === 0 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setTypedLength(total);
      setTypingIndex(null);
      return;
    }

    const charsPerSec = Math.min(600, Math.max(95, total * 0.9));
    let rafId = 0;
    let startTime: number | null = null;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsedSec = (now - startTime) / 1000;
      const nextLen = Math.min(total, Math.floor(elapsedSec * charsPerSec) + 1);
      setTypedLength(nextLen);

      if (nextLen < total) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setTypingIndex(null);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [typingIndex, messages]);

  function handleChatLinkNavigate(href: string) {
    setOpen(false);
    if (href.startsWith("/#") && window.location.pathname === "/") {
      const id = href.slice(2);
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
      }, 150);
      return;
    }
    router.push(href);
  }

  async function sendMessage(
    overrideContent?: string,
    displayContent?: string,
    options?: { isRetry?: boolean },
  ) {
    if (sendingRef.current || loading) return;

    const rawContent = (overrideContent ?? draft).trim();
    const visibleContent = (displayContent ?? rawContent).trim();

    if (rawContent.length === 0) {
      inputRef.current?.focus();
      return;
    }

    lastUserPayloadRef.current = {
      mode: "chat",
      rawContent,
      visibleContent,
    };

    const baseMessages = messages.filter((m, i) => {
      if (m.role !== "error") return true;
      return i !== messages.length - 1;
    });

    const nextMessages: ChatMessage[] = options?.isRetry
      ? baseMessages
      : [
          ...baseMessages,
          {
            role: "user",
            content: visibleContent,
            apiContent: rawContent,
          },
        ];

    const lastSuggestions = [...baseMessages]
      .reverse()
      .find((m) => m.role === "assistant" && m.suggestions?.length)
      ?.suggestions ?? [...QUICK_PROMPTS];

    sendingRef.current = true;

    try {
      if (!options?.isRetry) {
        setDraft("");
      }
      setMessages(nextMessages);
      setLoading(true);

      const apiMessages = nextMessages
        .filter(
          (m): m is ChatMessage & { role: "user" | "assistant" } =>
            m.role === "user" || m.role === "assistant",
        )
        .slice(-MAX_MESSAGES)
        .map(({ role, content: text, apiContent }) => ({
          role,
          content: apiContent ?? text,
        }));

      const outcome = await sendWithRetry(apiMessages);

      if (!outcome.ok) {
        if (outcome.kind === "rate_limit") {
          setRetryCooldown(outcome.retryAfterSeconds ?? 5);
        }
        setMessages((current) => [
          ...current,
          {
            role: "error",
            content: CHAT_ERROR_COPY[outcome.kind],
            errorKind: outcome.kind,
            suggestions: lastSuggestions,
          },
        ]);
        return;
      }

      setRetryCooldown(0);
      setMessages((current) => {
        setTypingIndex(current.length);
        setTypedLength(0);
        return [
          ...current,
          {
            role: "assistant",
            content: outcome.data.reply,
            suggestions: outcome.data.suggestions,
            fitCheck: outcome.data.fitCheck,
            projectOverview: outcome.data.projectOverview,
          },
        ];
      });
    } finally {
      sendingRef.current = false;
      setLoading(false);
    }
  }

  function patchFitRequirement(
    id: string,
    patch: Partial<
      Pick<JdExtractEditableState["requirements"][number], "name" | "priority">
    >,
  ) {
    invalidateFitEvaluation();
    setFitExtracted((current) => {
      if (!current) return current;
      return {
        ...current,
        requirements: current.requirements.map((req) =>
          req.id === id ? { ...req, ...patch } : req,
        ),
      };
    });
  }

  async function submitFitEvaluation(
    extractionOverride?: JdExtractEditableState,
  ) {
    const extraction = extractionOverride ?? fitExtracted;
    if (!extraction || fitEvalLoading || fitEvalSendingRef.current) return;

    fitEvalSendingRef.current = true;
    setFitEvalError(null);
    setFitEvalLoading(true);
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(
        () => controller.abort(),
        JD_EVALUATE_CLIENT_TIMEOUT_MS,
      );
      let response: Response;
      try {
        response = await fetch("/api/chat/fit-check/evaluate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            job: extraction.job,
            requirements: extraction.requirements,
          }),
          signal: controller.signal,
        });
      } finally {
        window.clearTimeout(timeoutId);
      }

      const data = (await response.json()) as {
        error?: string;
        evaluation?: FitEvaluationResponse;
      };

      if (!response.ok) {
        setFitEvalError(data.error ?? "Could not complete fit evaluation.");
        setFitJdStage("preview");
        return;
      }

      if (!data.evaluation) {
        setFitEvalError("Unexpected response from server.");
        setFitJdStage("preview");
        return;
      }

      setFitEvaluation(data.evaluation);
    } catch (error) {
      const aborted =
        error instanceof DOMException && error.name === "AbortError";
      setFitEvalError(
        aborted
          ? "Evaluation timed out. Try again in a moment."
          : "Network error while evaluating fit.",
      );
      setFitJdStage("preview");
    } finally {
      fitEvalSendingRef.current = false;
      setFitEvalLoading(false);
    }
  }

  async function submitJdExtract(payload: {
    pastedText: string;
    files: File[];
  }) {
    if (fitExtractLoading) return;
    lastJdPayloadRef.current = payload;
    setFitLastFailed(false);
    setFitExtractError(null);
    setFitEvalError(null);
    setFitEvaluation(null);
    setFitExtractLoading(true);
    try {
      const form = new FormData();
      if (payload.pastedText) {
        form.append("pastedText", payload.pastedText);
      }
      for (const file of payload.files) {
        form.append("files", file);
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(
        () => controller.abort(),
        JD_EXTRACT_CLIENT_TIMEOUT_MS,
      );
      let response: Response;
      try {
        response = await fetch("/api/chat/fit-check/extract", {
          method: "POST",
          body: form,
          signal: controller.signal,
        });
      } finally {
        window.clearTimeout(timeoutId);
      }

      const data = (await response.json()) as {
        error?: string;
        extraction?: JdExtractEditableState;
        sourceDocuments?: Array<{
          filename: string;
          extension: string;
          charCount: number;
          warnings: string[];
        }>;
        warnings?: string[];
      };

      if (!response.ok) {
        setFitLastFailed(true);
        setFitExtractError(data.error ?? "Could not extract requirements.");
        return;
      }

      if (!data.extraction) {
        setFitLastFailed(true);
        setFitExtractError("Unexpected response from server.");
        return;
      }

      const extracted: JdExtractEditableState = {
        ...data.extraction,
        _meta: {
          warnings: data.warnings ?? [],
          sourceDocuments: data.sourceDocuments ?? [],
        },
      };
      setFitExtracted(extracted);
      setFitJdStage("preview");
      setJdExtractExpanded(true);
      await submitFitEvaluation(extracted);
    } catch (error) {
      setFitLastFailed(true);
      const aborted =
        error instanceof DOMException && error.name === "AbortError";
      setFitExtractError(
        aborted
          ? "Extraction timed out. Try a shorter paste or fewer files."
          : "Network error while extracting requirements.",
      );
    } finally {
      setFitExtractLoading(false);
    }
  }

  async function sendFitCheck(
    requirements: string,
    options?: { isRetry?: boolean },
  ) {
    if (sendingRef.current || loading) return;

    const rawContent = requirements.trim();
    const visibleContent = `Fit Check:\n${rawContent}`;
    if (rawContent.length === 0) return;

    lastUserPayloadRef.current = {
      mode: "fit",
      rawContent,
      visibleContent,
    };

    const baseMessages = messages.filter((m, i) => {
      if (m.role !== "error") return true;
      return i !== messages.length - 1;
    });

    const nextMessages: ChatMessage[] = options?.isRetry
      ? baseMessages
      : [
          ...baseMessages,
          {
            role: "user",
            content: visibleContent,
            apiContent: rawContent,
          },
        ];

    const lastSuggestions = [...baseMessages]
      .reverse()
      .find((m) => m.role === "assistant" && m.suggestions?.length)
      ?.suggestions ?? [...QUICK_PROMPTS];

    sendingRef.current = true;

    try {
      setMessages(nextMessages);
      setLoading(true);

      const outcome = await sendWithRetry([], {
        path: "/api/chat/fit-check",
        body: { requirements: rawContent },
      });

      if (!outcome.ok) {
        if (outcome.kind === "rate_limit") {
          setRetryCooldown(outcome.retryAfterSeconds ?? 5);
        }
        setMessages((current) => [
          ...current,
          {
            role: "error",
            content: CHAT_ERROR_COPY[outcome.kind],
            errorKind: outcome.kind,
            suggestions: lastSuggestions,
          },
        ]);
        return;
      }

      setRetryCooldown(0);
      setMessages((current) => {
        setTypingIndex(current.length);
        setTypedLength(0);
        return [
          ...current,
          {
            role: "assistant",
            content: outcome.data.reply,
            suggestions: outcome.data.suggestions,
            fitCheck: outcome.data.fitCheck,
          },
        ];
      });
    } finally {
      sendingRef.current = false;
      setLoading(false);
    }
  }

  useEffect(() => {
    const panel = fitPanelRef.current;
    if (!panel || fitFollowUpMessages.length === 0) return;
    panel.scrollTop = panel.scrollHeight;
  }, [fitFollowUpMessages, fitFollowUpLoading]);

  async function sendFitFollowUp(
    overrideContent?: string,
    displayContent?: string,
    options?: { isRetry?: boolean },
  ) {
    if (
      sendingRef.current ||
      fitFollowUpLoading ||
      !fitEvaluation ||
      !fitExtracted
    ) {
      return;
    }

    const rawContent = (overrideContent ?? draft).trim();
    const visibleContent = (displayContent ?? rawContent).trim();
    if (rawContent.length === 0) {
      inputRef.current?.focus();
      return;
    }

    const baseMessages = fitFollowUpMessages.filter((m, i) => {
      if (m.role !== "error") return true;
      return i !== fitFollowUpMessages.length - 1;
    });

    lastUserPayloadRef.current = {
      mode: "fit_followup",
      rawContent,
      visibleContent,
    };

    const nextMessages: ChatMessage[] = options?.isRetry
      ? baseMessages
      : [
          ...baseMessages,
          {
            role: "user",
            content: visibleContent,
            apiContent: rawContent,
          },
        ];

    sendingRef.current = true;

    try {
      if (!options?.isRetry) {
        setDraft("");
      }
      setFitFollowUpMessages(nextMessages);
      setFitFollowUpLoading(true);

      const apiMessages = nextMessages
        .filter(
          (m): m is ChatMessage & { role: "user" | "assistant" } =>
            m.role === "user" || m.role === "assistant",
        )
        .slice(-MAX_MESSAGES)
        .map(({ role, content: text, apiContent }) => ({
          role,
          content: apiContent ?? text,
        }));

      const outcome = await sendWithRetry(apiMessages, {
        body: {
          messages: apiMessages,
          fitContext: {
            extraction: fitExtracted,
            evaluation: fitEvaluation,
          },
        },
      });

      if (!outcome.ok) {
        if (outcome.kind === "rate_limit") {
          setRetryCooldown(outcome.retryAfterSeconds ?? 5);
        }
        setFitFollowUpMessages((current) => [
          ...current,
          {
            role: "error",
            content: CHAT_ERROR_COPY[outcome.kind],
            errorKind: outcome.kind,
          },
        ]);
        return;
      }

      setRetryCooldown(0);
      setFitFollowUpMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: outcome.data.reply,
          suggestions: outcome.data.suggestions,
          fitCheck: outcome.data.fitCheck,
          projectOverview: outcome.data.projectOverview,
        },
      ]);
    } finally {
      sendingRef.current = false;
      setFitFollowUpLoading(false);
    }
  }

  function handleRetry() {
    const last = lastUserPayloadRef.current;
    if (!last) return;
    if (last.mode === "fit") {
      void sendFitCheck(last.rawContent, { isRetry: true });
      return;
    }
    if (last.mode === "fit_followup") {
      void sendFitFollowUp(last.rawContent, last.visibleContent, {
        isRetry: true,
      });
      return;
    }
    void sendMessage(last.rawContent, last.visibleContent, { isRetry: true });
  }

  if (!open) {
    return (
      <button
        ref={launcherRef}
        type="button"
        suppressHydrationWarning
        aria-label="Open chat"
        aria-expanded={false}
        aria-controls="portfolio-chat"
        onClick={() => setOpen(true)}
        className={`group fixed bottom-5 right-5 z-[160] flex size-20 cursor-pointer items-center justify-center rounded-2xl transition-all duration-300 hover:scale-105 hover:drop-shadow-[0_0_18px_rgb(220_38_38_/_0.65)] active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 sm:size-34 md:size-38 ${
          visible
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-6 opacity-0"
        }`}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-3 rounded-full bg-red-800/20 blur-md animate-ping"
          style={{ animationDuration: "2.4s" }}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-3 rounded-full bg-red-700/20 blur-lg animate-pulse"
        />
        <Image
          src="/media/chatbot-btn.png"
          alt="Open chat"
          width={1024}
          height={1000}
          className="relative z-10 h-full w-full object-contain"
        />
      </button>
    );
  }

  return (
    <>
      <div
        ref={backdropRef}
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className="fixed inset-0 z-[155] bg-black/55 opacity-0 backdrop-blur-md"
      />
      <section
        ref={dialogRef}
        id="portfolio-chat"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitleId}
        className="play-regular fixed bottom-5 right-5 z-[160] flex h-[95vh] w-[42vw] flex-col overflow-hidden rounded-2xl bg-zinc-900 text-zinc-100 opacity-0 shadow-[0_24px_80px_rgb(0_0_0_/_0.75)] will-change-transform"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 p-4">
          <div className="flex min-w-0 flex-1 items-start gap-2 sm:gap-3">
            <div className="size-12 shrink-0">
              <Image
                src="/media/chatbot-btn.png"
                alt=""
                width={1024}
                height={1000}
                className="h-full w-full scale-135 object-cover"
              />
            </div>
            <div className="flex min-w-0 flex-1 items-start justify-between gap-2 sm:gap-3">
              <div className="min-w-0 flex-1 pr-1">
                <h3
                  id={titleId}
                  className="play-regular text-xl font-bold leading-tight tracking-tight text-zinc-100 sm:text-2xl"
                >
                  Hey, I&apos;m Broot! 👋
                </h3>
                <p
                  id={subtitleId}
                  className="play-regular mt-0.5 max-w-[14rem] text-[11px] leading-snug text-zinc-400 sm:max-w-xs sm:text-xs"
                >
                  {CHAT_HEADER_SUBTITLE}
                </p>
              </div>
              <div
                role="tablist"
                aria-label="Chat sections"
                className="inline-flex shrink-0 items-center gap-1.5 self-center overflow-hidden rounded-xl border-[1px] border-zinc-700/30 bg-zinc-800/50 p-0.5 sm:self-start"
              >
                {CHAT_HOME_TABS.map((tab) => {
                  const selected = homePanel === tab.id;
                  const TabIcon = tab.Icon;
                  const activeWrap =
                    "group block cursor-pointer duration-200 hover:drop-shadow-[0_0_18px_rgb(220_38_38_/0.65)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200";
                  const inactiveWrap =
                    "group block cursor-pointer duration-200 opacity-90 transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200";

                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      id={`portfolio-chat-tab-${tab.id}`}
                      aria-selected={selected}
                      aria-controls={`portfolio-chat-panel-${tab.id}`}
                      onClick={() => setHomePanel(tab.id)}
                      className={selected ? activeWrap : inactiveWrap}
                    >
                      <SlantFace
                        side={tab.side}
                        size="compact-sm"
                        icon={
                          <TabIcon
                            className="size-3.5 md:size-4"
                            strokeWidth={2.25}
                            aria-hidden
                          />
                        }
                        label={tab.label}
                        bgClass={selected ? "bg-red-800" : ""}
                        textClass={selected ? "text-zinc-200" : "text-zinc-500"}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {(homePanel === "chat" && messages.length > 0) ||
            (homePanel === "fit" &&
              (fitJdStage === "preview" ||
                fitExtracted !== null ||
                fitEvaluation !== null ||
                fitExtractError !== null ||
                fitEvalError !== null ||
                fitLastFailed)) ? (
              <button
                type="button"
                aria-label={
                  homePanel === "fit"
                    ? "Reset JD Analyzer"
                    : "Clear conversation"
                }
                title={
                  homePanel === "fit"
                    ? "Reset JD Analyzer"
                    : "Clear conversation"
                }
                onClick={() => {
                  if (homePanel === "fit") {
                    setFitJdStage("input");
                    setFitExtracted(null);
                    setFitEvaluation(null);
                    setFitFollowUpMessages([]);
                    setFitExtractError(null);
                    setFitEvalError(null);
                    setFitLastFailed(false);
                    lastJdPayloadRef.current = null;
                    return;
                  }
                  setMessages([]);
                  setRetryCooldown(0);
                  setTypingIndex(null);
                  setTypedLength(0);
                }}
                className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
              >
                <LuRotateCcw className="size-4" aria-hidden />
              </button>
            ) : null}
            <button
              type="button"
              suppressHydrationWarning
              aria-label="Close chat"
              onClick={() => setOpen(false)}
              className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
            >
              <LuX className="size-4" aria-hidden />
            </button>
          </div>
        </div>

        <div className="relative min-h-0 flex-1 border-t border-zinc-700/30">
          <div
            ref={(node) => {
              chatPanelRef.current = node;
              listRef.current = node;
            }}
            id="portfolio-chat-panel-chat"
            role="tabpanel"
            aria-labelledby="portfolio-chat-tab-chat"
            aria-hidden={homePanel !== "chat"}
            tabIndex={homePanel === "chat" ? 0 : -1}
            className="absolute inset-0 flex flex-col gap-5 overflow-y-auto px-4 py-5 sm:px-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-red-400"
          >
            {messages.length === 0 ? (
              <div className="my-auto flex flex-col items-center text-center">
                <p className="text-3xl font-semibold text-zinc-100">
                  Ask me anything about Arjit.
                </p>
                <p className="mt-1 max-w-xs text-sm leading-relaxed text-zinc-400">
                  Explore his NYX internship, full-stack projects, tech stack,
                  or how to reach out.
                </p>

                <div className="mt-5 flex w-full max-w-md flex-col gap-2">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="cursor-pointer rounded-xl border border-zinc-700/30 bg-zinc-800/50 px-3.5 py-2.5 text-left text-base text-zinc-300 transition-colors hover:border-red-800/60 hover:bg-white/[0.06] hover:text-white"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {messages.map((message, index) =>
              message.role === "user" ? (
                <div
                  key={`${message.role}-${index}`}
                  className="ml-auto min-w-0 max-w-[85%] break-words whitespace-pre-wrap rounded-2xl rounded-br-sm bg-red-800/90 px-4 py-2.5 text-lg leading-relaxed text-zinc-100"
                >
                  <span className="sr-only">You: </span>
                  {message.content}
                </div>
              ) : message.role === "error" ? (
                <div
                  key={`${message.role}-${index}`}
                  className="mb-6 flex flex-col gap-2"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center">
                      <Image
                        src="/media/chatbot-bg.png"
                        alt=""
                        width={1024}
                        height={1024}
                        className="h-full w-full scale-150 object-cover"
                      />
                    </span>
                    <ErrorBubble
                      kind={message.errorKind ?? "unknown"}
                      onRetry={handleRetry}
                      disabled={loading}
                      cooldown={retryCooldown}
                      isOffline={isOffline}
                    />
                  </div>
                  {index === messages.length - 1 &&
                  message.suggestions &&
                  message.suggestions.length > 0 ? (
                    <div className="flex flex-wrap gap-2 pl-9.5 pt-2">
                      {message.suggestions.map((question) => (
                        <button
                          key={question}
                          type="button"
                          disabled={loading}
                          onClick={() => void sendMessage(question)}
                          className="cursor-pointer rounded-md border border-zinc-700/50 bg-zinc-800 px-3 py-1.5 text-left text-base text-zinc-300 transition-colors hover:border-red-700/70 hover:bg-red-950/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {question}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div
                  key={`${message.role}-${index}`}
                  className="group/msg mb-6 flex min-w-0 flex-col gap-2"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center ">
                      <Image
                        src="/media/chatbot-bg.png"
                        alt=""
                        width={1024}
                        height={1024}
                        className="h-full w-full object-cover scale-150"
                      />
                    </span>
                    <div className="min-w-0 max-w-[85%] flex-1 break-words text-xl leading-relaxed text-zinc-200">
                      <span className="sr-only">Assistant: </span>
                      {renderFormattedMessage(
                        typingIndex === index
                          ? message.content.slice(0, typedLength)
                          : message.content,
                        handleChatLinkNavigate,
                      )}
                    </div>
                  </div>
                  {typingIndex !== index &&
                  message.projectOverview &&
                  message.projectOverview.projects.length > 0 ? (
                    <div className="space-y-2.5 pl-9.5 pt-2">
                      {message.projectOverview.projects.map((project, pIdx) => (
                        <ProjectCard
                          key={`${project.name}-${pIdx}`}
                          project={project}
                          onNavigate={handleChatLinkNavigate}
                        />
                      ))}
                    </div>
                  ) : null}

                  {typingIndex !== index &&
                  message.fitCheck &&
                  message.fitCheck.length > 0 ? (
                    <>
                      <FitCheckSummary items={message.fitCheck} />
                      <div className="grid grid-cols-1 gap-2.5 pl-9.5 pt-2 sm:grid-cols-2">
                        {message.fitCheck.map((item, fitIdx) => {
                          const isMatch = item.status === "match";
                          return (
                            <div
                              key={`${item.requirement}-${fitIdx}`}
                              className="rounded-xl border border-zinc-700/70 bg-zinc-800/80 p-4"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-lg font-bold text-zinc-100">
                                  {item.requirement}
                                </span>
                                <span
                                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider ${
                                    isMatch
                                      ? "bg-emerald-500/15 text-emerald-400"
                                      : "bg-amber-500/15 text-amber-300"
                                  }`}
                                >
                                  {isMatch ? (
                                    <>
                                      <LuCheck
                                        className="size-3.5"
                                        aria-hidden
                                      />
                                      Match
                                    </>
                                  ) : (
                                    <>
                                      <LuSparkles
                                        className="size-3.5"
                                        aria-hidden
                                      />
                                      Why Arjit Fits
                                    </>
                                  )}
                                </span>
                              </div>
                              <p className="mt-2 text-base leading-relaxed text-zinc-300">
                                {item.note}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : null}

                  {typingIndex !== index &&
                  index === messages.length - 1 &&
                  message.suggestions &&
                  message.suggestions.length > 0 ? (
                    <div className="flex flex-wrap gap-2 pl-9.5 pt-4">
                      {message.suggestions.map((question) => (
                        <button
                          key={question}
                          type="button"
                          disabled={loading}
                          onClick={() => void sendMessage(question)}
                          className="cursor-pointer rounded-md border bg-zinc-800 border-zinc-700/50 px-3 py-1.5 text-left text-base text-zinc-300 transition-colors hover:border-red-700/70 hover:bg-red-950/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {question}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ),
            )}

            {loading ? (
              <div className="flex items-center gap-2.5" role="status">
                <span className="flex size-7 shrink-0 items-center justify-center">
                  <Image
                    src="/media/chatbot-bg.png"
                    alt=""
                    width={1024}
                    height={1024}
                    className="h-full w-full scale-150 animate-pulse object-cover"
                  />
                </span>
                <span className="sr-only">Thinking...</span>
                <span className="flex items-center gap-1.5" aria-hidden="true">
                  <span
                    className="size-2 rounded-full bg-zinc-400 animate-bounce"
                    style={{ animationDelay: "0ms" }}
                  />
                  <span
                    className="size-2 rounded-full bg-zinc-400 animate-bounce"
                    style={{ animationDelay: "150ms" }}
                  />
                  <span
                    className="size-2 rounded-full bg-zinc-400 animate-bounce"
                    style={{ animationDelay: "300ms" }}
                  />
                </span>
              </div>
            ) : null}
          </div>

          <div
            ref={fitPanelRef}
            id="portfolio-chat-panel-fit"
            role="tabpanel"
            aria-labelledby="portfolio-chat-tab-fit"
            aria-hidden={homePanel !== "fit"}
            tabIndex={homePanel === "fit" ? 0 : -1}
            className="absolute inset-0 overflow-y-auto px-4 py-5 sm:px-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-red-400"
          >
            <div
              className={`mx-auto flex w-full flex-col pb-6 ${
                fitJdStage === "input" && !fitExtracted
                  ? "min-h-full justify-center max-w-xl"
                  : "justify-start pt-1"
              }`}
            >
              {fitExtractError ? (
                <div
                  ref={fitToastRef}
                  role="alert"
                  className="absolute top-4 right-4 z-30 flex w-[min(calc(100%-2rem),22rem)] items-start gap-3 rounded-xl border border-amber-500/30 bg-zinc-900/95 px-3.5 py-3 shadow-xl backdrop-blur-md will-change-transform"
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-base leading-none"
                  >
                    ⚠️
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-amber-100">
                      Couldn&apos;t analyze JD
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-zinc-300">
                      {fitExtractError}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss error"
                    onClick={() => setFitExtractError(null)}
                    className="shrink-0 cursor-pointer rounded-md p-1 text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-zinc-100"
                  >
                    <LuX className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : null}

              {fitExtracted ? (
                <div className="flex w-full flex-col gap-6">
                  <RecruiterJdPreview
                    data={fitExtracted}
                    expanded={jdExtractExpanded}
                    collapsible={Boolean(fitEvaluation) || fitEvalLoading}
                    onToggleExpanded={() =>
                      setJdExtractExpanded((current) => !current)
                    }
                    onUpdateJobField={(field, value) => {
                      invalidateFitEvaluation();
                      setFitExtracted((current) =>
                        current
                          ? {
                              ...current,
                              job: { ...current.job, [field]: value },
                            }
                          : current,
                      );
                    }}
                    onRenameRequirement={(id, name) =>
                      patchFitRequirement(id, { name })
                    }
                    onPriorityRequirement={(id, priority) =>
                      patchFitRequirement(id, { priority })
                    }
                  />
                  {fitEvalLoading ? <FitEvaluationLoader /> : null}
                  {fitEvalError && !fitEvalLoading ? (
                    <div
                      role="alert"
                      className="rounded-xl border border-amber-500/30 bg-zinc-900/90 px-3.5 py-3"
                    >
                      <p className="text-sm font-semibold text-amber-100">
                        Fit evaluation failed
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                        {fitEvalError}
                      </p>
                      <button
                        type="button"
                        disabled={fitEvalLoading}
                        onClick={() => void submitFitEvaluation()}
                        className="mt-2 cursor-pointer font-mono text-[10px] font-bold uppercase tracking-wider text-red-400 hover:text-red-300 disabled:opacity-50"
                      >
                        Retry evaluation
                      </button>
                    </div>
                  ) : null}
                  {fitEvaluation ? (
                    <>
                      <RecruiterFitEvaluationReport
                        embedded
                        extraction={fitExtracted}
                        evaluation={fitEvaluation}
                        onRetry={() => void submitFitEvaluation()}
                        retrying={fitEvalLoading}
                      />

                      {fitFollowUpMessages.length > 0 || fitFollowUpLoading ? (
                        <div className="flex flex-col gap-4 border-t border-white/[0.08] pt-5">
                          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-400">
                            Follow-up chat
                          </p>
                          {fitFollowUpMessages.map((message, index) =>
                            message.role === "user" ? (
                              <div
                                key={`fit-msg-${index}`}
                                className="ml-auto min-w-0 max-w-[85%] break-words whitespace-pre-wrap rounded-2xl rounded-br-sm bg-red-800/90 px-4 py-2.5 text-lg leading-relaxed text-zinc-100"
                              >
                                <span className="sr-only">You: </span>
                                {message.content}
                              </div>
                            ) : message.role === "error" ? (
                              <div
                                key={`fit-msg-${index}`}
                                className="flex items-start gap-2.5"
                              >
                                <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center">
                                  <Image
                                    src="/media/chatbot-bg.png"
                                    alt=""
                                    width={1024}
                                    height={1024}
                                    className="h-full w-full scale-150 object-cover"
                                  />
                                </span>
                                <ErrorBubble
                                  kind={message.errorKind ?? "unknown"}
                                  onRetry={handleRetry}
                                  disabled={fitFollowUpLoading}
                                  cooldown={retryCooldown}
                                  isOffline={isOffline}
                                />
                              </div>
                            ) : (
                              <div
                                key={`fit-msg-${index}`}
                                className="flex flex-col gap-2"
                              >
                                <div className="flex min-w-0 items-start gap-2.5">
                                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center">
                                    <Image
                                      src="/media/chatbot-bg.png"
                                      alt=""
                                      width={1024}
                                      height={1024}
                                      className="h-full w-full scale-150 object-cover"
                                    />
                                  </span>
                                  <div className="min-w-0 max-w-[85%] flex-1 break-words text-xl leading-relaxed text-zinc-200">
                                    <span className="sr-only">Assistant: </span>
                                    {renderFormattedMessage(
                                      message.content,
                                      handleChatLinkNavigate,
                                    )}
                                  </div>
                                </div>
                                {message.projectOverview &&
                                message.projectOverview.projects.length > 0 ? (
                                  <div className="space-y-2.5 pl-9.5 pt-2">
                                    {message.projectOverview.projects.map(
                                      (project, pIdx) => (
                                        <ProjectCard
                                          key={`${project.name}-${pIdx}`}
                                          project={project}
                                          onNavigate={handleChatLinkNavigate}
                                        />
                                      ),
                                    )}
                                  </div>
                                ) : null}
                                {index === fitFollowUpMessages.length - 1 &&
                                message.suggestions &&
                                message.suggestions.length > 0 ? (
                                  <div className="flex flex-wrap gap-2 pl-9.5 pt-2">
                                    {message.suggestions.map((question) => (
                                      <button
                                        key={question}
                                        type="button"
                                        disabled={fitFollowUpLoading}
                                        onClick={() =>
                                          void sendFitFollowUp(
                                            question,
                                            question,
                                          )
                                        }
                                        className="cursor-pointer rounded-md border border-zinc-700/50 bg-zinc-800 px-3 py-1.5 text-left text-base text-zinc-300 transition-colors hover:border-red-700/70 hover:bg-red-950/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                                      >
                                        {question}
                                      </button>
                                    ))}
                                  </div>
                                ) : null}
                              </div>
                            ),
                          )}

                          {fitFollowUpLoading ? (
                            <div
                              className="flex items-center gap-2.5"
                              role="status"
                            >
                              <span className="flex size-7 shrink-0 items-center justify-center">
                                <Image
                                  src="/media/chatbot-bg.png"
                                  alt=""
                                  width={1024}
                                  height={1024}
                                  className="h-full w-full scale-150 animate-pulse object-cover"
                                />
                              </span>
                              <span className="sr-only">Thinking...</span>
                              <span
                                className="flex items-center gap-1.5"
                                aria-hidden="true"
                              >
                                <span
                                  className="size-2 rounded-full bg-zinc-400 animate-bounce"
                                  style={{ animationDelay: "0ms" }}
                                />
                                <span
                                  className="size-2 rounded-full bg-zinc-400 animate-bounce"
                                  style={{ animationDelay: "150ms" }}
                                />
                                <span
                                  className="size-2 rounded-full bg-zinc-400 animate-bounce"
                                  style={{ animationDelay: "300ms" }}
                                />
                              </span>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </div>
              ) : (
                <RecruiterJdInput
                  loading={fitExtractLoading}
                  hasError={fitLastFailed}
                  onRetry={() => {
                    if (lastJdPayloadRef.current) {
                      void submitJdExtract(lastJdPayloadRef.current);
                    }
                  }}
                  onError={(msg) => setFitExtractError(msg)}
                  onSubmit={(payload) => void submitJdExtract(payload)}
                />
              )}
            </div>
          </div>
        </div>

        {/* Composer */}
        {homePanel === "chat" ||
        (homePanel === "fit" && fitEvaluation !== null) ? (
          <form
            className="p-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (homePanel === "fit") {
                void sendFitFollowUp();
              } else {
                void sendMessage();
              }
            }}
          >
            <div className="flex items-center gap-2 rounded-xl bg-zinc-800 px-3 py-2 transition-all ">
              <label htmlFor="portfolio-chat-input" className="sr-only">
                Message
              </label>
              <TextareaAutosize
                id="portfolio-chat-input"
                ref={inputRef}
                suppressHydrationWarning
                value={draft}
                maxLength={MAX_CONTENT_LENGTH}
                minRows={1}
                maxRows={5}
                placeholder={
                  homePanel === "fit"
                    ? "Ask a follow-up about this role fit..."
                    : "Ask anything about Arjit..."
                }
                disabled={homePanel === "fit" ? fitFollowUpLoading : loading}
                onChange={(event) => setDraft(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    if (homePanel === "fit") {
                      void sendFitFollowUp();
                    } else {
                      void sendMessage();
                    }
                  }
                }}
                className="max-h-36 min-h-12 w-full resize-none bg-transparent px-2 py-2.5 text-lg text-zinc-100 placeholder:text-zinc-500 outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                suppressHydrationWarning
                aria-label="Send message"
                disabled={
                  (homePanel === "fit" ? fitFollowUpLoading : loading) ||
                  draft.trim().length === 0
                }
                className="group shrink-0 cursor-pointer transition-[filter] duration-200 hover:drop-shadow-[0_0_14px_rgb(220_38_38_/_0.65)] disabled:cursor-not-allowed disabled:hover:drop-shadow-none"
              >
                <SlantFace
                  side="right"
                  size="compact"
                  icon={
                    <LuArrowUp
                      className="size-4 md:size-[1.125rem] "
                      strokeWidth={2.5}
                      aria-hidden
                    />
                  }
                  label=""
                  bgClass={
                    (homePanel === "fit" ? fitFollowUpLoading : loading) ||
                    draft.trim().length === 0
                      ? "bg-red-800/40"
                      : "bg-red-800"
                  }
                  textClass={
                    (homePanel === "fit" ? fitFollowUpLoading : loading) ||
                    draft.trim().length === 0
                      ? "text-zinc-400"
                      : "text-white"
                  }
                />
              </button>
            </div>
          </form>
        ) : null}
      </section>
    </>
  );
}
