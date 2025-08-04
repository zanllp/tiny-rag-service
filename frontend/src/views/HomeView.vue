<template>
  <main>
    <h1>Tiny RAG</h1>

    <!-- File Upload Section -->
    <div class="card">
      <h2>1. Upload Documents (.md or .txt)</h2>
      <form @submit.prevent="handleFileUpload">
        <input type="file" @change="onFileChange" accept=".md,.txt" />
        <button type="submit" :disabled="!selectedFile || isLoading">Upload</button>
      </form>
      <p v-if="uploadMessage">{{ uploadMessage }}</p>
    </div>

    <!-- Document List Section -->
    <div class="card">
      <h2>2. Indexed Documents</h2>
      <button @click="fetchDocuments" :disabled="isLoading">Refresh List</button>
      <ul>
        <li v-for="doc in documents" :key="doc.metadata.file_name">{{ doc.metadata.file_name }}</li>
      </ul>
    </div>

    <!-- Query Section -->
    <div class="card">
      <h2>3. Query Your Data</h2>
      <form @submit.prevent="handleQuery">
        <input type="text" v-model="question" placeholder="Ask a question..." />
        <button type="submit" :disabled="!question || isLoading">Ask</button>
      </form>
      <div v-if="answer.answer?.length > 0" class="answer-container">
        <h3>Retrieved Document Chunks ({{ answer.answer.length }})</h3>
        <ul>
          <li v-for="(item, index) in answer.answer" :key="index" class="retrieved-item">
            <div class="item-header">
              <div class="item-header-left">
                <span class="score">Similarity: {{ (item.score * 100).toFixed(2) }}%</span>
                <span class="doc-id">ID: {{ item.node.id_.slice(0, 8) }}</span>
                <span class="create-date">Created: {{ new Date(item.node.metadata.create_date).toLocaleString() }}</span>
              </div>
              <div class="item-header-right">
                <span class="file-name">Source: {{ item.node.metadata.file_name.split('\\').pop() }}</span>
              </div>
            </div>
            <div class="item-content">
              <pre class="item-text">{{ item.node.text }}</pre>
            </div>
          </li>
        </ul>
      </div>
    </div>

    <div v-if="isLoading" class="loading-overlay">
      <p>Processing...</p>
    </div>

  </main>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import axios from 'axios';

const API_URL = 'http://localhost:8000/api';

interface DocumentMetadata {
  file_name: string;
  create_date: string;
}

interface Document {
  id: string;
  external_id: string;
  collection: string;
  document: string;
  metadata: DocumentMetadata;
  embeddings: string;
}

interface SearchNode {
  id_: string;
  metadata: DocumentMetadata;
  text: string;
}

interface SearchResult {
  node: SearchNode;
  score: number;
}

interface SearchResponse {
  answer: SearchResult[];
}

const selectedFile = ref<File | null>(null);
const uploadMessage = ref('');
const documents = ref<Document[]>([]);
const question = ref('');
const answer = ref<SearchResponse>({ answer: [] });
const isLoading = ref(false);

const onFileChange = (event: Event) => {
  const target = event.target as HTMLInputElement;
  if (target.files) {
    selectedFile.value = target.files[0];
  }
};

const handleFileUpload = async () => {
  if (!selectedFile.value) return;

  const formData = new FormData();
  formData.append('file', selectedFile.value);

  isLoading.value = true;
  uploadMessage.value = '';
  try {
    const response = await axios.post(`${API_URL}/upload`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    uploadMessage.value = response.data.message;
    fetchDocuments(); // Refresh the list after upload
  } catch (error) {
    console.error('Error uploading file:', error);
    uploadMessage.value = 'Error uploading file. See console for details.';
  } finally {
    isLoading.value = false;
  }
};

const fetchDocuments = async () => {
  isLoading.value = true;
  try {
    const response = await axios.get(`${API_URL}/documents`);
    documents.value = response.data;
  } catch (error) {
    console.error('Error fetching documents:', error);
  } finally {
    isLoading.value = false;
  }
};

const handleQuery = async () => {
  if (!question.value) return;

  isLoading.value = true;
  answer.value = { answer: [] }; // Reset to an empty answer array
  try {
    const response = await axios.post(`${API_URL}/query`, { question: question.value });
    answer.value = response.data; // Set the response data which matches our type
  } catch (error) {
    console.error('Error querying:', error);
    // Optionally, handle error state in the answer array
  } finally {
    isLoading.value = false;
  }
};

// Fetch documents when the component is mounted
onMounted(() => {
  fetchDocuments();
});
</script>

<style scoped>
main {
  display: flex;
  flex-direction: column;
  gap: 2rem;
}

.card {
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.5rem;
  background-color: var(--color-background-soft);
}

h2 {
  margin-bottom: 1rem;
  color: var(--color-heading);
}

form {
  display: flex;
  gap: 1rem;
  align-items: center;
}

button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.answer-container {
  margin-top: 1rem;
}

.retrieved-item {
  list-style-type: none;
  margin-bottom: 1.5rem;
  background-color: var(--color-background-mute);
  border-radius: 8px;
  border: 1px solid var(--color-border);
  overflow: hidden;
}

.item-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1rem;
  font-size: 0.9rem;
  background-color: var(--color-background-soft);
  border-bottom: 1px solid var(--color-border);
}

.item-header-left {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.item-header-right {
  font-style: italic;
}

.score {
  color: #42b883;
  font-weight: bold;
}

.doc-id {
  color: #666;
  font-family: monospace;
}

.create-date {
  color: #666;
}

.file-name {
  color: #2c3e50;
}

.item-content {
  padding: 1rem;
}

.item-text {
  white-space: pre-wrap;
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.5;
  color: var(--color-text);
}

.answer-container h3 {
  margin-bottom: 1rem;
  color: var(--color-heading);
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.loading-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: rgba(0, 0, 0, 0.5);
    display: flex;
    justify-content: center;
    align-items: center;
    color: white;
    font-size: 1.5rem;
}
</style>