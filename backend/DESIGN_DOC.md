# Technical Design: Document Chunking Strategy in Tiny-RAG

**Author:** Gemini

**Status:** Implemented

## 1. Overview

This document outlines the technical design and implementation of the document chunking (splitting) strategy for the Tiny-RAG backend. The primary goal is to improve the relevance and accuracy of the retrieval-augmented generation (RAG) pipeline by ensuring that documents are split into semantically coherent and appropriately sized chunks before being indexed.

## 2. Problem Statement

The previous implementation indexed entire documents as a single unit. This approach has two major drawbacks:

1.  **Poor Retrieval Accuracy**: Large, monolithic document vectors represent the average meaning of the entire text, diluting the semantic signal of specific sections. This makes it difficult for the vector search to retrieve the most relevant context for a specific user query.
2.  **Context Window Limitations**: Feeding an entire large document into the Language Model's (LLM) context window is inefficient and often exceeds token limits, leading to errors or truncated context.

A robust document chunking strategy is necessary to create focused, smaller text chunks that lead to better retrieval quality and fit within the LLM's context window.

## 3. Chosen Solution: Sentence-Aware Splitting via LlamaIndex

We have chosen to implement a **Sentence-Aware Splitting** strategy. This approach is highly effective as it respects natural language structures (sentences) as the fundamental unit for chunking.

### 3.1. Tooling

We will leverage the built-in capabilities of the `llamaindex.js` library, which is already a core dependency of the project. Specifically, we will use:

*   **`SentenceSplitter`**: This is LlamaIndex's concrete implementation of a `NodeParser`. It intelligently splits text into sentences and then groups them into chunks of the desired size, ensuring semantic integrity.
*   **`Settings` Object**: We will configure the `SentenceSplitter` globally via the `Settings.nodeParser` property. This ensures that any indexing operation throughout the application will automatically use our defined chunking strategy, promoting consistency and maintainability.

### 3.2. Implementation Details

The implementation was added to `src/services/rag.ts`. We configured the `Settings` object at the application's entry point for RAG services.

```typescript
// src/services/rag.ts

import {
  // ... other imports
  Settings,
  SimpleNodeParser, // Imported the parser
} from "llamaindex";
// ...

// --- Global LlamaIndex Settings ---

// 1. Set the embedding model
Settings.embedModel = new GeminiEmbedding();

// 2. Set the node parser (for splitting documents into chunks)
Settings.nodeParser = new SimpleNodeParser({
  chunkSize: 1024, // The maximum size of a chunk in tokens
  chunkOverlap: 200, // The amount of overlap between chunks in tokens
});
```

### 3.3. Configuration Parameters

*   **`chunkSize: 1024`**: This defines the maximum size for each text chunk in tokens. A size of 1024 provides a substantial amount of context for the LLM without being excessively large. It's a good starting point for a variety of document types.
*   **`chunkOverlap: 200`**: This creates an overlap of 200 tokens between consecutive chunks. The overlap is crucial for preserving semantic context that might otherwise be lost at the boundary of a split. It ensures that sentences or ideas spanning two chunks are fully captured in at least one of them.

## 4. Design Rationale & Alternatives

### 4.1. Why Recursive Splitting?

*   **Semantic Cohesion**: It's more intelligent than fixed-size splitting because it prioritizes natural text structures (`\n\n`, `\n`, sentences), leading to more semantically complete chunks.
*   **Simplicity & Performance**: It is computationally efficient and easy to implement and configure within the existing `llamaindex` framework.

### 4.2. Alternatives Considered

*   **Fixed-Size Splitting**: Rejected because it naively splits text, often breaking sentences and paragraphs, which severely degrades the quality of the chunks.
*   **Semantic Splitting**: A more advanced technique that splits text based on semantic similarity. While potentially more accurate, it adds significant computational overhead during the indexing process and increases complexity. The recursive strategy was chosen as a more pragmatic and effective first step.
*   **Agentic Chunking**: An emerging technique where an LLM agent decides the optimal way to chunk a document. This is currently experimental and too complex for our immediate needs.

## 5. Impact

By implementing this chunking strategy, we expect to see:

*   **Improved Recall**: User queries will more accurately match relevant, focused text chunks.
*   **Higher Quality Generation**: The LLM will receive more precise and relevant context, leading to better, more factual answers.
*   **Increased Stability**: We will avoid errors related to exceeding the context window size.

## 6. Future Work

*   **Parameter Tuning**: The optimal `chunkSize` and `chunkOverlap` may vary depending on the nature of the indexed documents. We should consider running evaluations with different parameters to find the sweet spot for our specific use case.
*   **Advanced Strategies**: If retrieval quality still needs improvement, we can explore more advanced strategies like the **Parent Document Retriever**, where small chunks are used for retrieval, but larger parent chunks are passed to the LLM for context.
*   **Metadata-based Filtering**: Enhancing chunks with metadata (e.g., file name, section headers) can enable pre-filtering or post-filtering logic to further refine search results.
