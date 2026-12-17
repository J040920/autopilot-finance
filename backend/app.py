import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv

from ai_service import GeminiService
from finance_engine import FinancialSnapshot, build_snapshot

load_dotenv()


app = FastAPI(title="AUTOPILOT API", version="0.3.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:8080",
        "http://localhost:8080",
        "http://127.0.0.1:5500",
        "http://localhost:5500",
    ],
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)


class BillInput(BaseModel):
    id: str = Field(min_length=1)
    name: str = Field(min_length=1, max_length=100)
    amount_cents: int = Field(ge=0)
    priority: int = Field(ge=1, le=3)
    due_date: str = Field(min_length=10, max_length=10)
    status: str = Field(pattern="^(pending|paid)$")
    category: str = Field(min_length=1, max_length=100)


class AIChatInput(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    balance_cents: int = Field(ge=0)
    reserve_cents: int = Field(ge=0)
    bills: list[BillInput] = Field(default_factory=list)


gemini = GeminiService(
    api_key=os.getenv("GEMINI_API_KEY"),
    model=os.getenv("GEMINI_MODEL", "gemini-2.0-flash"),
)


@app.get("/health")
def health():
    return {"status": "ok", "ai_configured": gemini.is_configured}


@app.post("/api/ai/chat")
async def ai_chat(payload: AIChatInput):
    snapshot = build_snapshot(
        payload.balance_cents,
        payload.reserve_cents,
        [bill.model_dump() for bill in payload.bills],
    )
    result = await gemini.answer(payload.question, snapshot)
    if result is None:
        raise HTTPException(
            status_code=503,
            detail="Serviço de IA não configurado ou temporariamente indisponível.",
        )
    return result
