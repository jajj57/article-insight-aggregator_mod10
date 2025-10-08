# Backend – FastAPI

This is the backend API built using FastAPI. It serves data from Google Sheets or CSV files and provides endpoints for use by the frontend.

## Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

## Folder Structure

- `main.py`: Main FastAPI app
- `requirements.txt`: Python dependencies

## API Endpoints

- `GET /data`: Returns parsed CSV data
