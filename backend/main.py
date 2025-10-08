from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, EmailStr, HttpUrl
import httpx
import logging
from fastapi.middleware.cors import CORSMiddleware

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

WEBHOOK_URL = "https://jajj10057.app.n8n.cloud/webhook/cff4555c-7f88-40d2-98f1-2a698ea1692f"

app = FastAPI(title="URL to Summary Backend")

# Enable CORS for all origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    email: EmailStr
    article_url: HttpUrl
    session_id: str


@app.get("/")
async def root():
    return {
        "message": "URL to Summary Backend is running",
        "try_docs": "/docs",
        "endpoints": ["POST /a/chat", "GET /health"],
    }


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/test-webhook")
async def test_webhook():
    """Test endpoint to check if webhook is reachable"""
    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            response = await client.get(WEBHOOK_URL)
            return {
                "webhook_url": WEBHOOK_URL,
                "status_code": response.status_code,
                "response_text": response.text[:500],  # Limit response text
                "headers": dict(response.headers)
            }
        except httpx.RequestError as exc:
            logger.error(f"Webhook test failed: {exc}")
            return {
                "webhook_url": WEBHOOK_URL,
                "error": str(exc),
                "error_type": type(exc).__name__
            }


@app.post("/a/chat")
async def a_chat_endpoint(payload: ChatRequest):
    logger.info(f"Sending to webhook: {WEBHOOK_URL}")
    logger.info(f"Payload: {payload.model_dump(mode='json')}")
    
    async with httpx.AsyncClient(timeout=20.0) as client:
        try:
            # Use JSON mode so HttpUrl is converted to string
            response = await client.post(WEBHOOK_URL, json=payload.model_dump(mode="json"))
            logger.info(f"Webhook response status: {response.status_code}")
            logger.info(f"Webhook response headers: {dict(response.headers)}")
        except httpx.RequestError as exc:
            logger.error(f"Webhook request failed: {exc}")
            raise HTTPException(status_code=502, detail=f"Failed to reach webhook: {exc}")

    if response.status_code >= 400:
        logger.error(f"Webhook returned error {response.status_code}: {response.text}")
        raise HTTPException(status_code=502, detail={
            "message": "Webhook returned an error",
            "status_code": response.status_code,
            "body": response.text,
        })

    try:
        data = response.json()
    except ValueError:
        data = {"message": response.text}

    return {"ok": True, "webhook_response": data}
