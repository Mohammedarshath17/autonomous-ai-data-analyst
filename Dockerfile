FROM node:24-bookworm-slim AS frontend
WORKDIR /web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
COPY data/ /data/
RUN npm run build

FROM python:3.12-slim-bookworm
COPY --from=ghcr.io/astral-sh/uv:0.13.9 /uv /usr/local/bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-cache
COPY analyst/ analyst/
COPY data/ data/
COPY --from=frontend /web/dist web/dist
RUN chmod -R a+rX analyst data web .venv
ENV PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1
USER 10001:10001
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD [".venv/bin/python", "-c", "from urllib.request import urlopen; urlopen('http://127.0.0.1:3000/api/health', timeout=3)"]
CMD [".venv/bin/uvicorn", "analyst.main:app", "--host", "0.0.0.0", "--port", "3000"]
