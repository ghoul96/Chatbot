import "server-only";

import { voyage } from "@ai-sdk/voyage";
import { embed, embedMany } from "ai";
import postgres from "postgres";

const client = postgres(process.env.POSTGRES_URL ?? "");

// Voyage AI free tier: 200 million tokens free, no credit card required.
// voyage-3-lite produces 512-dimensional embeddings � fast and free.
const embeddingModel = voyage.textEmbeddingModel("voyage-3-lite");

// ---------------------------------------------------------------------------
// Chunking
// ---------------------------------------------------------------------------

/**
 * Split a long text into overlapping word-based chunks.
 * chunkSize = number of words per chunk (400 is a good default)
 * overlap   = words repeated at the start of each chunk to preserve context
 */
function chunkText(text: string, chunkSize = 400, overlap = 50): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks: string[] = [];

  for (let i = 0; i < words.length; i += chunkSize - overlap) {
    const chunk = words.slice(i, i + chunkSize).join(" ").trim();
    if (chunk.length > 0) chunks.push(chunk);
    if (i + chunkSize >= words.length) break;
  }

  return chunks;
}

// ---------------------------------------------------------------------------
// Ingest (store a new document)
// ---------------------------------------------------------------------------

/**
 * Chunks a document, generates Voyage AI embeddings, and stores everything
 * in Neon Postgres (pgvector). Call this after uploading a file to Vercel Blob.
 */
export async function ingestDocument({
  text,
  fileName,
  blobUrl,
  userId,
}: {
  text: string;
  fileName: string;
  blobUrl: string;
  userId: string;
}) {
  const chunks = chunkText(text);
  if (chunks.length === 0) return { chunks: 0 };

  // embedMany sends all chunks in one API call � much faster than a loop
  const { embeddings } = await embedMany({
    model: embeddingModel,
    values: chunks,
  });

  for (let i = 0; i < chunks.length; i++) {
    const vectorStr = `[${embeddings[i].join(",")}]`;
    await client`
      INSERT INTO "DocumentChunk" ("fileName", "blobUrl", "content", "embedding", "userId")
      VALUES (${fileName}, ${blobUrl}, ${chunks[i]}, ${vectorStr}::vector, ${userId}::uuid)
    `;
  }

  return { chunks: chunks.length };
}

// ---------------------------------------------------------------------------
// Search (find relevant chunks for a query)
// ---------------------------------------------------------------------------

export type ChunkResult = {
  fileName: string;
  content: string;
  similarity: number;
};

/**
 * Embeds the user query with Voyage AI and finds the most similar document
 * chunks using cosine similarity (pgvector).
 * Only returns chunks with similarity > 0.4 to filter irrelevant results.
 */
export async function findRelevantChunks(
  query: string,
  limit = 5,
): Promise<ChunkResult[]> {
  const { embedding } = await embed({ model: embeddingModel, value: query });
  const vectorStr = `[${embedding.join(",")}]`;

  const results = await client<ChunkResult[]>`
    SELECT
      "fileName",
      "content",
      (1 - ("embedding" <=> ${vectorStr}::vector))::float AS similarity
    FROM "DocumentChunk"
    WHERE "embedding" IS NOT NULL
      AND 1 - ("embedding" <=> ${vectorStr}::vector) > 0.4
    ORDER BY similarity DESC
    LIMIT ${limit}
  `;

  return results;
}
