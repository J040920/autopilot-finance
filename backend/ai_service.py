import os
from typing import Any

import httpx


SYSTEM_INSTRUCTION = """
Você é o AUTOPILOT AI, um assistente financeiro explicativo.
Use apenas os dados financeiros calculados fornecidos pelo sistema.
Nunca presuma saldo, reserva, despesas ou autorização que não estejam nos dados.
Nunca execute, autorize ou confirme pagamentos.
Nunca peça senha, PIN, código bancário, CPF, chave Pix ou dados sensíveis.
Priorize reserva financeira, necessidades essenciais e vencimentos.
Explique em português brasileiro, de forma objetiva e profissional.
Cada recomendação deve ser identificada como sugestão, não como instrução financeira obrigatória.
Se o cenário for insuficiente, explique o risco e alternativas possíveis sem alterar os valores calculados.
"""


class GeminiService:
    def __init__(self, api_key: str | None, model: str):
        self.api_key = api_key
        self.model = model

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    async def answer(self, question: str, snapshot: dict[str, Any]) -> dict[str, Any] | None:
        if not self.is_configured:
            return None

        endpoint = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model}:generateContent"
        )
        payload = {
            "system_instruction": {
                "parts": [{"text": SYSTEM_INSTRUCTION.strip()}]
            },
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {
                            "text": (
                                "Dados financeiros calculados pelo motor determinístico "
                                f"(valores em centavos): {snapshot}\n\n"
                                f"Pergunta do usuário: {question}"
                            )
                        }
                    ],
                }
            ],
            "generationConfig": {
                "temperature": 0.2,
                "topP": 0.8,
                "maxOutputTokens": 700,
            },
        }

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                response = await client.post(
                    endpoint,
                    params={"key": self.api_key},
                    json=payload,
                )
        except httpx.HTTPError:
            return None

        if response.status_code >= 400:
            return None

        body = response.json()
        candidates = body.get("candidates", [])
        if not candidates:
            return None
        text = candidates[0].get("content", {}).get("parts", [{}])[0].get("text")
        if not text:
            return None

        return {
            "answer": text.strip(),
            "provider": "Google Gemini",
            "model": self.model,
            "movements_executed": False,
            "snapshot": snapshot,
        }
