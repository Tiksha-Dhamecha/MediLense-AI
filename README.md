# MediLens AI

Medical report upload and OCR text extraction app.

- **Frontend:** React + Vite (`Frontend/`) — http://localhost:3000  
- **Backend:** FastAPI + PaddleOCR (`Backend/`) — http://localhost:8000  

> MediLens AI extracts text from medical reports for review. It does **not** provide medical diagnosis or advice.

---

## Prerequisites

| Tool | Version | Notes |
|------|---------|--------|
| Node.js | 18+ | Frontend |
| Python | **3.10–3.12** | **3.12 recommended.** PaddleOCR does not support Python 3.14 |
| Git | any | Optional |

On Windows, install Python 3.12 from [python.org](https://www.python.org/downloads/) and ensure `py -3.12` works.

---

## Quick start (Windows)

### 1. Backend

```powershell
cd Backend

# First time: create venv + install deps (or just run start.bat)
py -3.12 -m venv .venv312
.\.venv312\Scripts\activate
python -m pip install -U pip setuptools
pip install -r requirements.txt

# Create env file
copy .env.example .env

# Start API
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Or use the helper script (creates `.venv312` and `.env` if missing):

```powershell
cd Backend
.\start.bat
```

Verify OCR is ready:

- http://localhost:8000/health  
- http://localhost:8000/health/ocr → should show `"status": "ready", "engine": "paddleocr"`  
- API docs: http://localhost:8000/docs  

### 2. Frontend

Open a **second** terminal:

```powershell
cd Frontend
npm install
copy .env.example .env
npm run dev
```

Open http://localhost:3000

---

## Environment files

### Backend (`Backend/.env`)

```env
SECRET_KEY=change-me-to-a-long-random-secret-key
DATABASE_URL=sqlite:///./medilens.db
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
ENABLE_PADDLE_OCR=true
OCR_LANG=en
UPLOAD_DIR=./storage/uploads
```

SQLite is the default. No Docker or Postgres required for local development.

### Frontend (`Frontend/.env`)

```env
VITE_API_URL=http://localhost:8000
```

---

## Typical usage flow

1. Start backend (port **8000**) and frontend (port **3000**).
2. Register / sign in.
3. Upload a PDF, PNG, JPG, or TXT report.
4. Wait for OCR, then review extracted text.
5. If a run fails, use **Retry OCR** on the result page.

Supported uploads: `.pdf`, `.png`, `.jpg`, `.jpeg`, `.txt` (max 10 MB by default).

---

## Important notes

- **Always use `.venv312` (Python 3.12)** for the backend. The older `.venv` on Python 3.14 cannot run PaddleOCR and will show “PaddleOCR is not available”.
- First OCR startup may download models and take a few minutes.
- Uploaded files are stored under `Backend/storage/` (gitignored; may contain sensitive data).
- Database tables are created automatically on startup when using SQLite.

---

## Optional: run backend tests

```powershell
cd Backend
.\.venv312\Scripts\activate
python -m pytest tests/ -v
```

---

## Project layout

```text
MediLense-AI/
├── Backend/          # FastAPI, auth, upload, OCR
│   ├── app/
│   ├── tests/
│   ├── requirements.txt
│   ├── start.bat
│   └── .env.example
├── Frontend/         # React UI
│   ├── src/
│   ├── package.json
│   └── .env.example
└── README.md
```

---

## Troubleshooting

| Problem | Fix |
|--------|-----|
| `PaddleOCR is not available` | Stop the server and start with `Backend\start.bat` or `.venv312` (Python 3.12) |
| Login `401` | Register first, or check email/password |
| Frontend cannot reach API | Confirm backend is on `:8000` and `VITE_API_URL=http://localhost:8000` |
| CORS errors | Ensure `CORS_ORIGINS` includes `http://localhost:3000` |
| Port 8000 in use | Stop the other process, or change the uvicorn `--port` |
