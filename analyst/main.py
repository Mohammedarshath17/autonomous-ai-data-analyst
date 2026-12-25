import logging
from pathlib import Path
from time import perf_counter
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

from .engine import analyze
from .planner import Unsupported

app = FastAPI(title="Retail analyst", version="0.1.0")
logger = logging.getLogger("uvicorn.error")


class Question(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    question: str = Field(min_length=1, max_length=200)
    months: Literal[3, 6, 12] = 12


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/analyze")
def answer(request: Question):
    started = perf_counter()
    try:
        result = analyze(request.question, request.months)
    except Unsupported as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    logger.info(
        "metric=%s dimension=%s elapsed_ms=%.2f",
        result["plan"].metric,
        result["plan"].dimension,
        1000 * (perf_counter() - started),
    )
    return result


dist = Path(__file__).resolve().parents[1] / "web" / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="dashboard")
