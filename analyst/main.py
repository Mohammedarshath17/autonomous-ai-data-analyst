import logging
import os
import secrets
from pathlib import Path
from time import perf_counter
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import Response
from fastapi.security import HTTPBasic
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

from .engine import analyze
from .planner import Unsupported

app = FastAPI(title="Luma India", version="1.0.0")
logger = logging.getLogger("uvicorn.error")


basic = HTTPBasic(auto_error=False)


@app.middleware("http")
async def authenticate(request: Request, call_next):
    """Optional HTTP Basic access for self-hosting behind a TLS reverse proxy."""
    password = os.environ.get("LUMA_PASSWORD")
    if password is not None and request.url.path != "/api/health":
        if len(password) < 16:
            return Response(
                "Server password configuration is invalid.", status_code=503
            )
        try:
            credentials = await basic(request)
        except HTTPException:
            credentials = None
        username = os.environ.get("LUMA_USER", "analyst")
        if credentials is None or not (
            secrets.compare_digest(credentials.username.encode(), username.encode())
            and secrets.compare_digest(credentials.password.encode(), password.encode())
        ):
            return Response(
                "Sign in to Luma.",
                status_code=401,
                headers={"WWW-Authenticate": 'Basic realm="Luma"'},
            )
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    if password is not None:
        response.headers["Cache-Control"] = "no-store"
    return response


class Question(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    question: str = Field(min_length=1, max_length=200)
    months: Literal[1, 3, 6, 12] = 12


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
