-- Switch from 1536-dim (OpenAI) to 512-dim (Voyage AI) embeddings.
-- Drops the old embedding column and index, recreates with correct dimensions.

DROP INDEX IF EXISTS document_chunk_embedding_idx;

ALTER TABLE "DocumentChunk" DROP COLUMN IF EXISTS "embedding";

ALTER TABLE "DocumentChunk" ADD COLUMN "embedding" vector(512);

CREATE INDEX IF NOT EXISTS document_chunk_embedding_idx
  ON "DocumentChunk" USING hnsw (embedding vector_cosine_ops);
