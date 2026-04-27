-- Enable the pgvector extension for storing and searching embedding vectors
CREATE EXTENSION IF NOT EXISTS vector;

-- Store chunked text from uploaded documents with Voyage AI embeddings (512 dims)
CREATE TABLE IF NOT EXISTS "DocumentChunk" (
  "id"        uuid        PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "fileName"  text        NOT NULL,
  "blobUrl"   text        NOT NULL,
  "content"   text        NOT NULL,
  "embedding" vector(512),
  "createdAt" timestamp   NOT NULL DEFAULT now(),
  "userId"    uuid        NOT NULL REFERENCES "User"("id")
);

-- HNSW index for fast cosine similarity search
CREATE INDEX IF NOT EXISTS document_chunk_embedding_idx
  ON "DocumentChunk" USING hnsw (embedding vector_cosine_ops);
