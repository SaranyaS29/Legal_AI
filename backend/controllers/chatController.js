const Chunk = require('../models/Chunk');
const Document = require('../models/Document');
const QueryHistory = require('../models/QueryHistory');
const { getEmbedding, generateAnswer, EMBEDDING_DIMENSIONS } = require('../utils/gemini');

// Simple cosine similarity calculator
const cosineSimilarity = (vecA, vecB) => {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
  let dotProduct = 0.0;
  let normA = 0.0;
  let normB = 0.0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
};

// @desc    Query the legal assistant (RAG)
// @route   POST /api/chat
// @access  Private
const queryAssistant = async (req, res) => {
  const { query, documentId } = req.body;

  if (!query) {
    return res.status(400).json({ message: 'Query text is required' });
  }

  try {
    // 1. Generate embedding for user's query
    const queryEmbedding = await getEmbedding(query);

    // 2. Fetch candidate chunks from MongoDB
    const chunkFilter = { userId: req.user._id };
    if (documentId) {
      chunkFilter.documentId = documentId;
    }

    // Populate document metadata (like name) to display source information
    const candidateChunks = await Chunk.find(chunkFilter).populate('documentId', 'name');

    if (candidateChunks.length === 0) {
      return res.status(200).json({
        query,
        response: "No documents have been uploaded yet. Please upload a PDF legal document first before asking questions.",
        sources: [],
      });
    }

    // 3. Ignore chunks created by older embedding models with incompatible dimensions.
    const compatibleChunks = candidateChunks.filter((chunk) => (
      Array.isArray(chunk.embedding) && chunk.embedding.length === queryEmbedding.length
    ));

    if (compatibleChunks.length === 0) {
      return res.status(200).json({
        query,
        response: `The uploaded document embeddings are not compatible with the current Gemini embedding model (${EMBEDDING_DIMENSIONS} dimensions). Please delete and re-upload the affected PDF document(s) so LexiBot can reprocess them with the updated model.`,
        sources: [],
      });
    }

    // 4. Compute cosine similarity for each compatible candidate chunk
    const similarities = compatibleChunks.map((chunk) => {
      const sim = cosineSimilarity(queryEmbedding, chunk.embedding);
      return {
        chunk,
        similarity: sim,
      };
    });

    // 5. Sort and pick top K chunks (e.g. top 4) above a threshold (e.g. 0.20)
    const topChunks = similarities
      .filter((item) => item.similarity > 0.20)
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 4);

    if (topChunks.length === 0) {
      return res.status(200).json({
        query,
        response: "I'm sorry, but I cannot find any relevant sections in the uploaded document(s) to answer your question.",
        sources: [],
      });
    }

    // 6. Construct the context prompt for Gemini API
    let contextText = '';
    const sources = [];

    topChunks.forEach((item, index) => {
      const docName = item.chunk.documentId ? item.chunk.documentId.name : 'Unknown Document';
      contextText += `\n--- Snippet ${index + 1} (Document: "${docName}", Page: ${item.chunk.pageNumber}) ---\n${item.chunk.text}\n`;
      
      // Save source metadata for UI display
      sources.push({
        text: item.chunk.text,
        pageNumber: item.chunk.pageNumber,
        documentName: docName,
      });
    });

    const prompt = `You are a professional AI Legal Document Assistant. Below are relevant snippets extracted from the user's uploaded legal documents.
Use ONLY the provided snippets to answer the user's question. 

Strict Rules:
1. Base your answer EXCLUSIVELY on the provided snippets.
2. If the answer is not contained within the snippets or if the snippets do not provide enough context, respond exactly with: "I'm sorry, but I cannot find the answer to this question in the uploaded document(s)."
3. Do not make up facts, draw on external knowledge, or extend the context beyond what is written.
4. Keep the tone professional, objective, and clear.

Document Snippets:
${contextText}

User's Question:
${query}

AI Response:`;

    // 7. Generate answer using Gemini
    const responseText = await generateAnswer(prompt);

    // 8. Save to QueryHistory
    const queryHistory = await QueryHistory.create({
      userId: req.user._id,
      query,
      response: responseText,
      documentId: documentId || null,
      sources,
    });

    res.status(200).json({
      _id: queryHistory._id,
      query: queryHistory.query,
      response: queryHistory.response,
      sources: queryHistory.sources,
      createdAt: queryHistory.createdAt,
    });
  } catch (error) {
    console.error('RAG Query Error:', error);
    res.status(500).json({
      message: 'Failed to process legal query',
      error: error.message,
    });
  }
};

// @desc    Get query history for current user
// @route   GET /api/chat/history
// @access  Private
const getQueryHistory = async (req, res) => {
  try {
    const history = await QueryHistory.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50); // limit to last 50 queries
    res.json(history);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a query history record
// @route   DELETE /api/chat/history/:id
// @access  Private
const deleteQueryHistory = async (req, res) => {
  try {
    const history = await QueryHistory.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!history) {
      return res.status(404).json({ message: 'History record not found' });
    }

    await history.deleteOne();
    res.json({ message: 'History record removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  queryAssistant,
  getQueryHistory,
  deleteQueryHistory,
};
