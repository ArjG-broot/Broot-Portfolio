import type { JdRequirement } from "@/server/recruiter/jd-extract-schema";
import { GEMINI_EMBEDDING_BATCH_SIZE, embedTexts } from "./gemini-embed";
import {
  DEFAULT_EXPANSION_SOURCE_ID,
  type ExpandedKnowledgeChunk,
  KnowledgeRetrievalError,
  retrieveWithExpansionFromEmbedding,
  validateRetrievalQuestion,
  type RetrieveKnowledgeOptions,
} from "./knowledge-retrieval";

export type RequirementRetrievalResult = {
  requirementId: string;
  /** Short requirement label from extraction (`name`). */
  requirement: string;
  originalText: string;
  retrievalQuery: string;
  chunks: ExpandedKnowledgeChunk[];
  embeddingError?: string;
  retrievalError?: string;
};

export type JdRequirementRetrievalStats = {
  requirementCount: number;
  uniqueQueryCount: number;
  embeddingApiRequestCount: number;
  vectorSearchCount: number;
};

export type JdRequirementRetrievalOutcome = {
  results: RequirementRetrievalResult[];
  stats: JdRequirementRetrievalStats;
};

export type JdRequirementRetrievalDependencies = {
  embedTextsImpl?: (texts: string[]) => Promise<number[][]>;
  retrieveWithExpansionFromEmbeddingImpl?: (
    queryEmbedding: number[],
    options?: RetrieveKnowledgeOptions,
  ) => Promise<ExpandedKnowledgeChunk[]>;
};

type PlannedRequirement = {
  requirement: JdRequirement;
  queryKey: string;
};

function requirementRetrievalQuery(requirement: JdRequirement): string {
  const fromKeywords = (requirement.keywords ?? []).join(" ").trim();
  if (fromKeywords.length > 0) return fromKeywords;
  const fromText = requirement.originalText.trim();
  if (fromText.length > 0) return fromText;
  return requirement.name.trim();
}

export function planJdRequirementQueries(
  requirements: JdRequirement[],
): {
  planned: PlannedRequirement[];
  uniqueQueries: string[];
} {
  const planned: PlannedRequirement[] = [];
  const uniqueQueries: string[] = [];
  const seen = new Map<string, number>();

  for (const requirement of requirements) {
    const queryKey = requirementRetrievalQuery(requirement);
    planned.push({ requirement, queryKey });
    if (queryKey.length === 0) continue;
    if (!seen.has(queryKey)) {
      seen.set(queryKey, uniqueQueries.length);
      uniqueQueries.push(queryKey);
    }
  }

  return { planned, uniqueQueries };
}

export function countEmbeddingApiRequests(uniqueQueryCount: number): number {
  if (uniqueQueryCount === 0) return 0;
  return Math.ceil(uniqueQueryCount / GEMINI_EMBEDDING_BATCH_SIZE);
}

/**
 * Embeds unique query strings in API-safe batches. Failed batches mark only
 * their queries as null without affecting other batches.
 */
export async function embedUniqueQueriesBatched(
  uniqueQueries: string[],
  embedTextsImpl: (texts: string[]) => Promise<number[][]> = embedTexts,
): Promise<Map<string, number[] | null>> {
  const embeddings = new Map<string, number[] | null>();
  if (uniqueQueries.length === 0) return embeddings;

  for (let index = 0; index < uniqueQueries.length; index += GEMINI_EMBEDDING_BATCH_SIZE) {
    const batch = uniqueQueries.slice(index, index + GEMINI_EMBEDDING_BATCH_SIZE);
    try {
      const vectors = await embedTextsImpl(batch);
      if (vectors.length !== batch.length) {
        throw new Error(
          `Embedding count mismatch: expected ${batch.length}, received ${vectors.length}.`,
        );
      }
      for (let offset = 0; offset < batch.length; offset += 1) {
        embeddings.set(batch[offset]!, vectors[offset] ?? null);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Embedding batch failed.";
      for (const query of batch) {
        embeddings.set(query, null);
      }
      if (process.env.NODE_ENV !== "production") {
        console.warn("[jd-requirement-retrieval] embed_batch_failed", {
          batchSize: batch.length,
          message,
        });
      }
    }
  }

  return embeddings;
}

function cloneChunks(chunks: ExpandedKnowledgeChunk[]): ExpandedKnowledgeChunk[] {
  return chunks.map((chunk) => ({ ...chunk }));
}

/**
 * Retrieves portfolio knowledge independently for each extracted JD requirement.
 * Embeddings are batched and deduplicated by identical retrievalQuery text.
 */
export async function retrieveKnowledgeForJdRequirements(
  requirements: JdRequirement[],
  options: RetrieveKnowledgeOptions & JdRequirementRetrievalDependencies = {},
): Promise<JdRequirementRetrievalOutcome> {
  if (requirements.length === 0) {
    return {
      results: [],
      stats: {
        requirementCount: 0,
        uniqueQueryCount: 0,
        embeddingApiRequestCount: 0,
        vectorSearchCount: 0,
      },
    };
  }

  const embedTextsImpl = options.embedTextsImpl ?? embedTexts;
  const retrieveImpl =
    options.retrieveWithExpansionFromEmbeddingImpl ??
    retrieveWithExpansionFromEmbedding;

  const sourceId = options.sourceId?.trim() || DEFAULT_EXPANSION_SOURCE_ID;
  const retrievalOptions: RetrieveKnowledgeOptions = {
    ...options,
    sourceId,
  };

  const { planned, uniqueQueries } = planJdRequirementQueries(requirements);
  const embeddings = await embedUniqueQueriesBatched(
    uniqueQueries,
    embedTextsImpl,
  );

  const chunksByQuery = new Map<string, ExpandedKnowledgeChunk[]>();
  const retrievalErrorByQuery = new Map<string, string>();
  let vectorSearchCount = 0;

  for (const queryKey of uniqueQueries) {
    const vector = embeddings.get(queryKey);
    if (!vector) {
      chunksByQuery.set(queryKey, []);
      continue;
    }

    try {
      validateRetrievalQuestion(queryKey);
    } catch (error) {
      const message =
        error instanceof KnowledgeRetrievalError
          ? error.message
          : "Invalid retrieval query.";
      retrievalErrorByQuery.set(queryKey, message);
      chunksByQuery.set(queryKey, []);
      continue;
    }

    try {
      const chunks = await retrieveImpl(vector, retrievalOptions);
      chunksByQuery.set(queryKey, chunks);
      vectorSearchCount += 1;
    } catch (error) {
      const message =
        error instanceof KnowledgeRetrievalError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Retrieval failed.";
      retrievalErrorByQuery.set(queryKey, message);
      chunksByQuery.set(queryKey, []);
    }
  }

  const results: RequirementRetrievalResult[] = planned.map(
    ({ requirement, queryKey }) => {
      if (queryKey.length === 0) {
        return {
          requirementId: requirement.id,
          requirement: requirement.name,
          originalText: requirement.originalText,
          retrievalQuery: queryKey,
          chunks: [],
          embeddingError: "Retrieval query is empty.",
        };
      }

      const vector = embeddings.get(queryKey);
      if (!vector) {
        return {
          requirementId: requirement.id,
          requirement: requirement.name,
          originalText: requirement.originalText,
          retrievalQuery: queryKey,
          chunks: [],
          embeddingError: "Failed to generate embedding for this query.",
        };
      }

      const retrievalError = retrievalErrorByQuery.get(queryKey);
      const chunks = cloneChunks(chunksByQuery.get(queryKey) ?? []);

      return {
        requirementId: requirement.id,
        requirement: requirement.name,
        originalText: requirement.originalText,
        retrievalQuery: queryKey,
        chunks,
        ...(retrievalError ? { retrievalError } : {}),
      };
    },
  );

  return {
    results,
    stats: {
      requirementCount: requirements.length,
      uniqueQueryCount: uniqueQueries.length,
      embeddingApiRequestCount: countEmbeddingApiRequests(uniqueQueries.length),
      vectorSearchCount,
    },
  };
}