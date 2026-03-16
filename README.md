# Peblo Adaptive Quiz Engine

A full-stack prototype for the Peblo Backend Engineer Challenge. It ingests educational PDFs, chunks and stores the extracted content, generates traceable quiz questions, exposes retrieval and submission APIs, and adapts difficulty based on student performance. A small browser UI is included to demo the flow quickly.

## Stack

- FastAPI for the API layer
- SQLite for structured storage
- `pypdf` with `pdftotext` fallback for PDF extraction
- Optional OpenAI-compatible quiz generation via environment variables
- Vanilla HTML, CSS, and JavaScript for the demo UI

## Project structure

```text
app/
  api/              API routes
  models/           Pydantic schemas
  services/         Ingestion, generation, repository, adaptive logic
  storage/          SQLite setup
frontend/           Static UI served by FastAPI
samples/            Place sample outputs or demo assets here
```

## Setup

1. Create a virtual environment and install dependencies.

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

2. Copy `.env.example` to `.env` and configure values if needed.

```bash
copy .env.example .env
```

3. Start the application.

```bash
uvicorn app.main:app --reload
```

4. Open `http://127.0.0.1:8000`.

## Environment variables

- `DATABASE_PATH`: SQLite database file path
- `LLM_PROVIDER`: `mock` or `openai`
- `OPENAI_API_KEY`: required only when `LLM_PROVIDER=openai`
- `OPENAI_MODEL`: OpenAI model name
- `DEFAULT_QUIZ_BATCH`: default `GET /api/quiz` size
- `CHUNK_SIZE`: target chunk size in characters
- `CHUNK_OVERLAP`: overlap carried into the next chunk

## API overview

- `POST /api/ingest`: upload a PDF and persist extracted chunks
- `DELETE /api/sources/{source_id}`: remove a source and its related chunks/questions
- `POST /api/generate-quiz`: create quiz questions from stored chunks
- `GET /api/quiz`: fetch questions by topic, subject, and difficulty
- `POST /api/submit-answer`: record an answer and update recommended difficulty
- `GET /api/dashboard`: inspect stored sources and totals

## Sample API flows

### Ingest a PDF

```bash
curl -X POST "http://127.0.0.1:8000/api/ingest" ^
  -H "accept: application/json" ^
  -H "Content-Type: multipart/form-data" ^
  -F "file=@peblo_pdf_grade1_math_numbers.pdf"
```

### Generate questions

```bash
curl -X POST "http://127.0.0.1:8000/api/generate-quiz" ^
  -H "Content-Type: application/json" ^
  -d "{\"source_id\":\"SRC_12345678\",\"limit_per_chunk\":3}"
```

### Retrieve quiz questions

```bash
curl "http://127.0.0.1:8000/api/quiz?topic=Shapes&student_id=S001"
```

### Submit an answer

```bash
curl -X POST "http://127.0.0.1:8000/api/submit-answer" ^
  -H "Content-Type: application/json" ^
  -d "{\"student_id\":\"S001\",\"question_id\":\"Q_ABCD1234\",\"selected_answer\":\"3\"}"
```

## Adaptive logic

The adaptive engine uses a simple, deterministic progression:

- Correct answer: move one level up (`easy -> medium -> hard`)
- Incorrect answer: move one level down (`hard -> medium -> easy`)

The current recommendation is stored per student in `student_profiles` and reused when the next quiz is requested.

## Notes

- Generated questions always retain `source_chunk_id` for traceability.
- PDF extraction now prefers `pdftotext` first for faster text-heavy document processing, and each ingest response returns `processing_ms`.
- If `LLM_PROVIDER=openai` is configured, the app attempts live generation. If that fails, it falls back to a local deterministic generator so the app remains demoable offline.
- The UI is intentionally lightweight; the backend architecture is the primary focus of the submission.
