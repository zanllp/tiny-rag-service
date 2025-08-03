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
      <div v-if="answer" class="answer">
        <strong>Answer:</strong>
        <p>{{ answer }}</p>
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

const selectedFile = ref<File | null>(null);
const uploadMessage = ref('');
const documents = ref<any[]>([]);
const question = ref('');
const answer = ref('');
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
  answer.value = '';
  try {
    const response = await axios.post(`${API_URL}/query`, { question: question.value });
    answer.value = response.data.answer;
  } catch (error) {
    console.error('Error querying:', error);
    answer.value = 'Error getting answer. See console for details.';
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

.answer {
  margin-top: 1rem;
  padding: 1rem;
  background-color: var(--color-background-mute);
  border-radius: 4px;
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