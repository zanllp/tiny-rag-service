
import { Pool } from "pg";
import {
  VectorStoreIndex,
  storageContextFromDefaults,
  Document,
  Settings,
  SentenceSplitter, // Import the concrete splitter
  NodeWithScore, // Import the type for retriever results
} from "llamaindex";
import { promises as fs } from "fs";
import { SimpleDirectoryReader } from "@llamaindex/readers/directory";
import { PGVectorStore } from "@llamaindex/postgres";
import { GeminiEmbedding, Gemini, GEMINI_MODEL } from "@llamaindex/google";

import dotenv from "dotenv";
dotenv.config();

// --- Global LlamaIndex Settings ---

// 1. Set the embedding model
Settings.embedModel = new GeminiEmbedding();

// 2. Set the LLM for response generation (Not needed for retrieval-only mode)
// Settings.llm = new Gemini({ model: GEMINI_MODEL.GEMINI_2_0_FLASH });

// 3. Set the node parser (for splitting documents into chunks)
// This will be used by default when we call VectorStoreIndex.fromDocuments
Settings.nodeParser = new SentenceSplitter({
  chunkSize: 1024, // The maximum size of a chunk in tokens
  chunkOverlap: 200, // The amount of overlap between chunks in tokens
});

// Initialize the PGVectorStore
async function getVectorStore () {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  })
// drop llamaindex_vector2 table if it exists
 //  await pool.query('DROP TABLE IF EXISTS llamaindex_vector2');

  // 创建 vector 扩展和必要的表
  await pool.query(`
    CREATE EXTENSION IF NOT EXISTS vector;
    
    CREATE TABLE IF NOT EXISTS llamaindex_vector2 (
      id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
      external_id VARCHAR,
      collection VARCHAR,
      document TEXT,
      metadata JSONB DEFAULT '{}',
      embeddings VECTOR(768)
    );

    -- 创建必要的索引
    CREATE INDEX IF NOT EXISTS llamaindex_vector2_external_id_idx ON llamaindex_vector2(external_id);
    CREATE INDEX IF NOT EXISTS llamaindex_vector2_collection_idx ON llamaindex_vector2(collection);
    CREATE INDEX IF NOT EXISTS llamaindex_vector2_embedding_idx ON llamaindex_vector2 
    USING hnsw (embeddings vector_ip_ops) 
    WITH (m = 16, ef_construction = 64);

    -- 创建 KV Store 表
    CREATE TABLE IF NOT EXISTS llamaindex_kv_store (
      id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
      collection VARCHAR,
      key VARCHAR,
      value JSONB DEFAULT '{}'
    );
    
    CREATE INDEX IF NOT EXISTS idx_llamaindex_kv_store_collection ON llamaindex_kv_store(collection);
    CREATE INDEX IF NOT EXISTS idx_llamaindex_kv_store_key ON llamaindex_kv_store(key);

    -- 创建 Document Store 表
    CREATE TABLE IF NOT EXISTS llamaindex_doc_store (
      id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
      collection VARCHAR,
      key VARCHAR,
      value JSONB DEFAULT '{}'
    );

    CREATE INDEX IF NOT EXISTS idx_llamaindex_doc_store_collection ON llamaindex_doc_store(collection);
    CREATE INDEX IF NOT EXISTS idx_llamaindex_doc_store_key ON llamaindex_doc_store(key);

    -- 创建 Index Store 表
    CREATE TABLE IF NOT EXISTS llamaindex_index_store (
      id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
      collection VARCHAR,
      key VARCHAR,
      value JSONB DEFAULT '{}'
    );

    CREATE INDEX IF NOT EXISTS idx_llamaindex_index_store_collection ON llamaindex_index_store(collection);
    CREATE INDEX IF NOT EXISTS idx_llamaindex_index_store_key ON llamaindex_index_store(key);
  `);
 

  const store = new PGVectorStore({
    client: pool, // Use the pool as the client 
    dimensions: 768,
    tableName: "llamaindex_vector2",
  })

  return store
}

// Generate and store the index from a file
export async function generateIndex (filePath: string): Promise<void> {
  console.log(`Generating index for file: ${filePath}`)

  const vectorStore = await getVectorStore()
  const storageContext = await storageContextFromDefaults({ vectorStore })

  // Read file content and create document
  const content = await fs.readFile(filePath, 'utf-8')
  const metadata = { file_name: filePath }
  console.log('Creating document with metadata:', metadata)
  const document = new Document({ text: content, metadata })
  
  // Create the index
  const res = await VectorStoreIndex.fromDocuments([document], { storageContext })
  console.log('Document indexed with metadata:', metadata)

  console.log("Index generated and stored successfully.", res)
}

// Query the RAG pipeline to get raw retrieved nodes
export async function query (question: string): Promise<NodeWithScore[]> {
  const vectorStore = await getVectorStore();
  const index = await VectorStoreIndex.fromVectorStore(vectorStore);

  // Create a retriever
  const retriever = index.asRetriever();

  // Retrieve the top N most similar nodes (chunks)
  const nodes = await retriever.retrieve(question);

  // Return the raw nodes with their scores
  return nodes;
}

// Get all indexed documents (a simple implementation)
export async function getDocuments (): Promise<any[]> {
  const vectorStore = await getVectorStore()
  const pool = (vectorStore as any).db as Pool

  // 获取所有数据进行检查
  const allData: any[] = await pool.query('SELECT * FROM public.llamaindex_vector2') as any
  console.log('Raw data from database:', typeof allData,Array.isArray(allData))

  // 从完整数据中提取文件名
  const documents = allData
    .filter(row => row.metadata && row.metadata.file_name)

  console.log('Processed documents:', documents.length)
  return documents
}
