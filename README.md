# CuraLink — AI Medical Research Assistant

CuraLink is a full-stack TypeScript MERN application that turns medical questions into grounded, citation-backed research briefs. Instead of generating free-form chatbot answers, it performs query understanding, multi-source retrieval, ranking, snippet grounding, and structured synthesis so users can inspect exactly which studies and trials support each claim.

## Core Features

- Structured intake + free-text chat (`patient`, `disease`, `additional query`, `location`)
- Session-aware follow-up resolution using persisted context
- Multi-source retrieval from PubMed, OpenAlex, and ClinicalTrials.gov
- Deterministic ranking with disease, recency, credibility, and intent signals
- Snippet extraction for transparent evidence grounding
- Citation-mapped final structured answers (`P1..`, `T1..`)
- Source-aware frontend tabs: Summary, Publications, Clinical Trials, Sources
- History-backed session continuation via MongoDB

## Architecture Summary

```text
curalink/
  client/  # React + Vite + Tailwind frontend
  server/  # Express + TypeScript + MongoDB + Ollama backend
```

### Backend flow

1. `POST /api/chat/message` receives user input + optional structured context.
2. Query understanding resolves follow-up context and expands search queries.
3. Broad retrieval executes against PubMed, OpenAlex, and ClinicalTrials.gov.
4. Ranking + snippet extraction selects top evidence candidates.
5. Citation mapping labels selected sources (`P*`, `T*`).
6. Ollama synthesizes a grounded structured answer from selected evidence only.
7. Assistant answer payload and retrieval summary are stored in Mongo history.

### Frontend flow

1. Start/restore session.
2. Submit first query or follow-up.
3. Render structured assistant response with source tabs.
4. Load and replay stored message history, including answer payloads.

## Retrieval Pipeline (Why this is not just a chatbot)

CuraLink does not rely on open-ended LLM responses alone. It first builds a retrieval plan, gathers evidence, ranks sources, extracts relevant snippets, and only then synthesizes a cautious answer constrained to selected evidence. The final response always includes traceable sources and limitations.

Pipeline stages:

- Query understanding (intent, disease context, follow-up resolution)
- Broad retrieval (PubMed + OpenAlex + ClinicalTrials.gov)
- Ranking (lexical + disease + recency + credibility + intent)
- Snippet extraction (deterministic sentence-level relevance)
- Grounded synthesis (Ollama JSON output validated by Zod)

## Tech Stack

### Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- Axios

### Backend

- Node.js
- Express
- TypeScript
- MongoDB + Mongoose
- Zod
- dotenv
- Ollama (local)

## Setup

1. Clone and enter project:

```bash
cd curalink
```

2. Install dependencies:

```bash
npm install
```

3. Create env files:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

4. Start MongoDB and Ollama (details below).

5. Run app:

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000`

## Environment Variables

### Server (`server/.env`)

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/curalink
CLIENT_ORIGIN=http://localhost:5173

OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5:7b-instruct
OLLAMA_FALLBACK_MODEL=llama3.1:8b-instruct
OLLAMA_TIMEOUT_MS=30000

ENABLE_SEMANTIC_RANKING=false
MAX_SELECTED_PUBLICATIONS=4
MAX_SELECTED_TRIALS=3

RETRIEVAL_LIMIT_PER_SOURCE=8
RETRIEVAL_CACHE_TTL_MINUTES=180
```

### Client (`client/.env`)

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

## Running MongoDB Locally

Use any local MongoDB setup you prefer.

Example with Docker:

```bash
docker run -d --name curalink-mongo -p 27017:27017 mongo:7
```

## Running Ollama Locally

1. Install Ollama: https://ollama.com/download
2. Start Ollama server (usually auto-starts as local service).
3. Pull required models:

```bash
ollama pull qwen2.5:7b-instruct
ollama pull llama3.1:8b-instruct
```

4. Verify:

```bash
curl http://localhost:11434/api/tags
```

## Build / Scripts

From repo root:

- `npm run dev` — run client + server
- `npm run build` — build server and client
- `npm run lint` — lint workspaces

## Demo Queries

- `Latest treatment for lung cancer`
- `Clinical trials for diabetes in Boston`
- `Top researchers in Alzheimer's disease`
- `Recent studies on heart disease risk reduction`
- Follow-up example after setting disease context:
  - `Can I take Vitamin D?`

## API Endpoints

- `GET /api/health`
- `POST /api/chat/start`
- `POST /api/chat/message`
- `GET /api/chat/:sessionId/history`
- `POST /api/retrieval/debug`

## Medical Disclaimer

CuraLink is for research support and educational exploration only. It does not provide medical advice, diagnosis, or treatment recommendations. Always consult licensed clinicians for patient care decisions.
