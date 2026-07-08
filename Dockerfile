FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

WORKDIR /app

COPY backend/requirements.txt backend/requirements.txt
RUN uv pip install --system --no-cache -r backend/requirements.txt

COPY backend backend
COPY frontend frontend

WORKDIR /app/backend

EXPOSE 47836

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "47836"]
