@echo off
cd /d "%~dp0"
if not exist .venv312 (
  echo Creating Python 3.12 virtualenv for OCR compatibility...
  py -3.12 -m venv .venv312
  .venv312\Scripts\python -m pip install -U pip
  .venv312\Scripts\python -m pip install -r requirements.txt
)
if not exist .env (
  echo Creating .env from .env.example...
  copy .env.example .env >nul
)
.venv312\Scripts\uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
