const { GoogleGenerativeAI } = require('@google/generative-ai');

let genAI = null;
let apiWarningLogged = false;
const EMBEDDING_MODEL = 'gemini-embedding-001';
const ANSWER_MODEL = 'gemini-2.5-flash';
const EMBEDDING_DIMENSIONS = 3072;
const EMBEDDING_MIN_INTERVAL_MS = 750;
const MAX_EMBEDDING_RETRIES = 4;

let nextEmbeddingRequestAt = 0;
let embeddingQueue = Promise.resolve();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getRetryDelayMs = (error, attempt) => {
  const message = error?.message || '';
  const retryMatch = message.match(/retry(?:Delay| in)[^\d]*(\d+(?:\.\d+)?)s/i);
  if (retryMatch) {
    return Math.ceil(Number(retryMatch[1]) * 1000) + 1000;
  }

  return Math.min(30000, 2000 * (attempt + 1));
};

const runEmbeddingRequest = (requestFn) => {
  const queuedRequest = embeddingQueue.then(async () => {
    const waitMs = Math.max(0, nextEmbeddingRequestAt - Date.now());
    if (waitMs > 0) {
      await sleep(waitMs);
    }

    nextEmbeddingRequestAt = Date.now() + EMBEDDING_MIN_INTERVAL_MS;
    return requestFn();
  });

  embeddingQueue = queuedRequest.catch(() => {});
  return queuedRequest;
};

const getGenAI = () => {
  if (genAI) return genAI;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    if (!apiWarningLogged) {
      console.warn('⚠️ WARNING: GEMINI_API_KEY is not set or is using the placeholder. AI operations will use mock/simulated fallbacks.');
      apiWarningLogged = true;
    }
    return null;
  }
  genAI = new GoogleGenerativeAI(apiKey);
  return genAI;
};


/**
 * Generate a 3072-dimensional embedding for the provided text.
 * @param {string} text 
 * @returns {Promise<number[]>}
 */
const getEmbedding = async (text) => {
  const client = getGenAI();
  if (!client) {
    // Generate a deterministic mock embedding based on character codes
    // Match gemini-embedding-001 dimensions so mock and live data stay compatible.
    const mockEmbed = new Array(EMBEDDING_DIMENSIONS).fill(0);
    const cleanText = text.toLowerCase();
    for (let i = 0; i < Math.min(cleanText.length, EMBEDDING_DIMENSIONS); i++) {
      mockEmbed[i] = cleanText.charCodeAt(i) / 255.0;
    }
    // normalize it
    const sumSq = mockEmbed.reduce((sum, val) => sum + val * val, 0);
    const magnitude = Math.sqrt(sumSq) || 1;
    return mockEmbed.map(v => v / magnitude);
  }

  const model = client.getGenerativeModel({ model: EMBEDDING_MODEL });

  for (let attempt = 0; attempt <= MAX_EMBEDDING_RETRIES; attempt++) {
    try {
      const result = await runEmbeddingRequest(() => model.embedContent(text));
      return result.embedding.values;
    } catch (error) {
      const isQuotaError = error?.message?.includes('[429 Too Many Requests]');
      if (!isQuotaError || attempt === MAX_EMBEDDING_RETRIES) {
        console.error('Error generating embedding via Gemini API:', error.message);
        throw new Error(`Gemini embedding failed using ${EMBEDDING_MODEL}: ${error.message}`);
      }

      const delayMs = getRetryDelayMs(error, attempt);
      console.warn(`Gemini embedding quota reached. Retrying in ${Math.ceil(delayMs / 1000)}s...`);
      await sleep(delayMs);
    }
  }
};

/**
 * Generate a text response using Gemini with a structured RAG prompt.
 * @param {string} prompt 
 * @returns {Promise<string>}
 */
const generateAnswer = async (prompt) => {
  const client = getGenAI();
  if (!client) {
    return "⚠️ [Mock Mode Indicator: GEMINI_API_KEY not configured]\n\nThis is a simulated AI response. Based on the uploaded document's matching sections, the legal clause mentions that agreements can be terminated by either party with a 30-day written notice, and all user data is governed by the privacy policy.";
  }

  try {
    const model = client.getGenerativeModel({ model: ANSWER_MODEL });
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error) {
    console.error('Error generating completion via Gemini API:', error.message);
    throw new Error(`Gemini answer generation failed using ${ANSWER_MODEL}: ${error.message}`);
  }
};

module.exports = {
  getEmbedding,
  generateAnswer,
  EMBEDDING_DIMENSIONS,
};
