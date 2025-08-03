import express from 'express';
import multer from 'multer';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { generateIndex, query, getDocuments } from './services/rag';

import dotenv from 'dotenv';
dotenv.config();

const app = express();
const port = process.env.PORT || 8000;

// Middleware
app.use(cors());
app.use(express.json());

// --- Multer Setup for File Uploads ---
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    // Use a timestamp to avoid name conflicts
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ storage: storage });

// --- API Routes ---

// Route to upload and process a file
app.post('/api/upload', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).send({ message: 'No file uploaded.' });
  }

  try {
    await generateIndex(req.file.path);
    res.status(200).send({ message: 'File uploaded and indexed successfully.' });
  } catch (error) {
        console.error('Error processing file:', error);
    const message = error instanceof Error ? error.message : "An unknown error occurred";
    res.status(500).send({ message: 'Error processing file.', error: message });
  }
});

// Route to ask a question
app.post('/api/query', async (req, res) => {
  const { question } = req.body;

  if (!question) {
    return res.status(400).send({ message: 'Question is required.' });
  }

  try {
    const answer = await query(question);
    res.status(200).send({ answer });
  } catch (error) {
        console.error('Error querying:', error);
    const message = error instanceof Error ? error.message : "An unknown error occurred";
    res.status(500).send({ message: 'Error querying.', error: message });
  }
});

// Route to get the list of indexed documents
app.get('/api/documents', async (req, res) => {
    try {
        const documents = await getDocuments();
        res.status(200).send(documents);
    } catch (error) {
        console.error('Error fetching documents:', error);
            const message = error instanceof Error ? error.message : "An unknown error occurred";
    res.status(500).send({ message: 'Error fetching documents.', error: message });
    }
});


// --- Server Initialization ---

app.listen(port, () => {
  console.log(`Backend server is running on http://localhost:${port}`);
});