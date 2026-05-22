const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const { protect } = require('./middleware/auth');

// Load environment variables
dotenv.config();

// Connect to Database
connectDB();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Routes
// 1. Auth routes
const { registerUser, loginUser } = require('./controllers/authController');
app.post('/api/auth/signup', registerUser);
app.post('/api/auth/login', loginUser);

// 2. Document routes
const { uploadDocument, getDocuments, deleteDocument } = require('./controllers/documentController');
app.post('/api/documents/upload', protect, uploadDocument);
app.get('/api/documents', protect, getDocuments);
app.delete('/api/documents/:id', protect, deleteDocument);

// 3. Chat / RAG routes
const { queryAssistant, getQueryHistory, deleteQueryHistory } = require('./controllers/chatController');
app.post('/api/chat', protect, queryAssistant);
app.get('/api/chat/history', protect, getQueryHistory);
app.delete('/api/chat/history/:id', protect, deleteQueryHistory);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Legal Document Assistant API is running' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  res.status(statusCode).json({
    message: err.message,
    stack: process.env.NODE_ENV === 'production' ? null : err.stack,
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
