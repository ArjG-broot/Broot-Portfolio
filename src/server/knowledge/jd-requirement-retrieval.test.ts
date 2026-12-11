import assert from "node:assert/strict";
import test from "node:test";
import { GEMINI_EMBEDDING_BATCH_SIZE } from "./gemini-embed";
import {
  countEmbeddingApiRequests,
  embedUniqueQueriesBatched,
  planJdRequirementQueries,
  retrieveKnowledgeForJdRequirements,
} from "./jd-requirement-retrieval";
import type { JdRequirement } from "@/server/recruiter/jd-extract-schema";
import {
  expandVectorResults,
  mergeExpansionResults,
  type ExpandedKnowledgeChunk,
  type RetrievedKnowledgeChunk,
} from "./knowledge-retrieval";

function mockRequirement(
  id: string,
  name: string,
  retrievalQuery: string,
): JdRequirement {
  return {
    id,
    name,
    originalText: name,
    category: "technical_skill",
    priority: "required",
    importance: "high",
    relationship: null,
    keywords: retrievalQuery.split(/\s+/).filter(Boolean),
  };
}

const vector768 = () => Array.from({ length: 768 }, (_, index) => index * 0.001);

test("planJdRequirementQueries deduplicates identical retrievalQuery strings", () => {
  const reqs = [
    mockRequirement("r1", "React", "react projects"),
    mockRequirement("r2", "React.js", "react projects"),
    mockRequirement("r3", "TypeScript", "typescript experience"),
  ];
  const plan = planJdRequirementQueries(reqs);
  assert.equal(plan.uniqueQueries.length, 2);
  assert.equal(plan.planned.length, 3);
});

test("countEmbeddingApiRequests for 16 unique queries uses two batches of eight", () => {
  assert.equal(countEmbeddingApiRequests(16), 2);
  assert.equal(countEmbeddingApiRequests(1), 1);
  assert.equal(countEmbeddingApiRequests(GEMINI_EMBEDDING_BATCH_SIZE), 1);
  assert.equal(countEmbeddingApiRequests(GEMINI_EMBEDDING_BATCH_SIZE + 1), 2);
});

test("retrieveKnowledgeForJdRequirements batches embeddings and retrieves per requirement", async () => {
  const embedCalls: string[][] = [];
  const retrieveCalls: number[][] = [];

  const requirements = [
    mockRequirement("a", "React", "react nyx"),
    mockRequirement("b", "TypeScript", "typescript projects"),
    mockRequirement("c", "React Query", "react nyx"),
  ];

  const outcome = await retrieveKnowledgeForJdRequirements(requirements, {
    embedTextsImpl: async (texts) => {
      embedCalls.push([...texts]);
      return texts.map(() => vector768());
    },
    retrieveWithExpansionFromEmbeddingImpl: async (embedding) => {
      const callNumber = retrieveCalls.length + 1;
      retrieveCalls.push([...embedding]);
      const suffix = callNumber === 1 ? "react" : "ts";
      return [
        {
          id: `chunk-${suffix}-${callNumber}`,
          section: "Section",
          content: `Evidence for ${suffix}`,
          chunkType: "project",
          projectName: "NYX",
          similarity: 0.9,
          expanded: false,
        },
      ];
    },
  });

  assert.equal(embedCalls.length, 1);
  assert.deepEqual(embedCalls[0], ["react nyx", "typescript projects"]);
  assert.equal(retrieveCalls.length, 2);
  assert.equal(outcome.stats.embeddingApiRequestCount, 1);
  assert.equal(outcome.stats.vectorSearchCount, 2);
  assert.equal(outcome.results.length, 3);

  const byId = new Map(outcome.results.map((row) => [row.requirementId, row]));
  assert.equal(byId.get("a")?.chunks[0]?.id, "chunk-react-1");
  assert.equal(byId.get("c")?.chunks[0]?.id, "chunk-react-1");
  assert.equal(byId.get("b")?.chunks[0]?.id, "chunk-ts-2");
  assert.equal(byId.get("a")?.requirement, "React");
  assert.notEqual(byId.get("a")?.chunks, byId.get("c")?.chunks);
});

test("failed embedding batch does not misassociate later batches", async () => {
  const unique = Array.from({ length: GEMINI_EMBEDDING_BATCH_SIZE + 2 }, (_, i) => `q${i}`);
  const requirements = unique.map((query, index) =>
    mockRequirement(`id-${index}`, `Req ${index}`, query),
  );

  let batchIndex = 0;
  const outcome = await retrieveKnowledgeForJdRequirements(requirements, {
    embedTextsImpl: async (texts) => {
      batchIndex += 1;
      if (batchIndex === 1) {
        throw new Error("batch 1 failed");
      }
      return texts.map(() => vector768());
    },
    retrieveWithExpansionFromEmbeddingImpl: async () => [
      {
        id: "ok",
        section: "S",
        content: "c",
        chunkType: null,
        projectName: null,
        similarity: 0.5,
        expanded: false,
      },
    ],
  });

  assert.equal(outcome.stats.embeddingApiRequestCount, 2);
  const firstBatchRows = outcome.results.slice(0, GEMINI_EMBEDDING_BATCH_SIZE);
  for (const row of firstBatchRows) {
    assert.equal(row.chunks.length, 0);
    assert.match(row.embeddingError ?? "", /embedding/i);
  }
  const lastRows = outcome.results.slice(GEMINI_EMBEDDING_BATCH_SIZE);
  for (const row of lastRows) {
    assert.equal(row.chunks.length, 1);
    assert.equal(row.embeddingError, undefined);
  }
  assert.equal(outcome.results[0]?.requirementId, "id-0");
  assert.equal(outcome.results.at(-1)?.requirementId, "id-9");
});

test("empty requirements returns empty outcome safely", async () => {
  const outcome = await retrieveKnowledgeForJdRequirements([]);
  assert.deepEqual(outcome.results, []);
  assert.equal(outcome.stats.requirementCount, 0);
});

test("expandVectorResults still merges project expansion chunks", async () => {
  const vectorResults: RetrievedKnowledgeChunk[] = [
    {
      id: "hit",
      sourceId: "portfolio_knowledge",
      documentId: "portfolio_knowledge:doc:1",
      chunkIndex: 0,
      section: "Project: Broot-Chess",
      sectionPath: null,
      chunkType: "project",
      projectName: "Broot-Chess",
      content: "lead hit",
      embeddingModel: "gemini-embedding-001",
      similarity: 0.85,
    },
  ];

  const supabase = {
    from() {
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        then(resolve: (value: { data: unknown; error: null }) => void) {
          resolve({
            data: [
              {
                id: "expanded-1",
                document_id: "portfolio_knowledge:doc:1",
                section: "Project: Broot-Chess",
                chunk_type: "project",
                project_name: "Broot-Chess",
                content: "expanded chunk",
              },
            ],
            error: null,
          });
          return undefined as unknown as Promise<void>;
        },
      };
    },
  };

  const expanded = await expandVectorResults(
    vectorResults,
    "portfolio_knowledge",
    supabase as never,
  );

  assert.ok(expanded.some((chunk) => chunk.id === "expanded-1" && chunk.expanded));
  assert.ok(expanded.some((chunk) => chunk.id === "hit" && !chunk.expanded));
});

test("mergeExpansionResults deduplicates chunk ids", () => {
  const duplicate: ExpandedKnowledgeChunk = {
    id: "same",
    section: "S",
    content: "x",
    chunkType: null,
    projectName: null,
    similarity: 0.5,
    expanded: true,
  };
  const merged = mergeExpansionResults([], [duplicate, { ...duplicate }]);
  assert.equal(merged.length, 1);
});