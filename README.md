# AI Legal Document Assistant (LexiBot)

A lightweight, beginner-friendly RAG (Retrieval-Augmented Generation) application designed for querying legal documents like Privacy Policies, Terms of Service, and contracts.

## Key Features
- **Secure Authentication**: User sign up and login (JWT-based).
- **PDF Text Ingestion**: Extracts text page-by-page.
- **AI Vector Search**: Custom local Cosine Similarity computation in JavaScript — runs out-of-the-box on a local MongoDB instance without requiring complex cloud vector index configurations (like MongoDB Atlas Search).
- **Gemini API Integration**: Uses `text-embedding-004` for high-quality semantic representations and `gemini-1.5-flash` for contextual legal Q&A.
- **Reference Citations**: Details the source document and page number for every response.
- **Dashboard Query Logs**: Tracks history of uploads and answers.

---

## Technical Stack
- **Frontend**: React (Vite, custom Vanilla CSS, HSL palette, dark theme).
- **Backend**: Node.js + Express.
- **Database**: MongoDB (Mongoose models for Users, Documents, Chunks, and Logs).
- **Text Parsing**: `pdf-parse` (pure JS PDF text extraction).
- **AI Models**: Google Gemini API via `@google/generative-ai`.

---

## Getting Started

### Prerequisites
1. **Node.js**: Ensure Node.js (v18+) is installed.
2. **MongoDB**: Make sure MongoDB is running locally (e.g. `mongodb://localhost:27017`) or configure an Atlas URI.

---

### Installation & Run

#### 1. Setup Backend
1. Open a terminal and navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Open `.env` and set your **Gemini API Key**:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/legal_doc_assistant
   JWT_SECRET=super_secret_jwt_key_legal_assistant_987654321
   GEMINI_API_KEY=your-gemini-api-key-here
   ```
   *Note: If no Gemini API key is configured, the server will enter "Mock Mode" using deterministic simulated vectors and preset responses so you can preview the complete UI and dashboard immediately.*
3. Run the development server:
   ```bash
   npm run dev
   ```
   The backend API will run on `http://localhost:5000`.

#### 2. Setup Frontend
1. Open a new terminal and navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Start the Vite React development server:
   ```bash
   npm run dev
   ```
   The frontend UI will run on `http://localhost:5173`. Open this URL in your web browser.

---

## How to Test
1. Register a new user account (e.g., Username: `lawyer_bob`, Password: `password123`).
2. Upload a sample legal PDF document (such as a generic privacy policy or contract).
3. Wait for the status indicator to turn to **processed** (polls automatically in the background).
4. Go to **Legal Chat**, select the document scope (or leave as All Documents), and type a search query:
   - *"What is the policy on user data termination?"*
   - *"Find the dispute resolution clause"*
5. View the response. Click the matching source tags (e.g. `PrivacyPolicy.pdf (Page 2)`) to open a popup detailing the exact extracted clause text!
6. Visit the **Dashboard** to review your query history, which can be expanded inline or reopened directly in the chat panel.
