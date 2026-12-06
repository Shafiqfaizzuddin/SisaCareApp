FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app
COPY pyproject.toml /app/backend/pyproject.toml
COPY container-constraints.txt /app/backend/container-constraints.txt
COPY app /app/backend/app
RUN python -m pip install --no-cache-dir \
        -c /app/backend/container-constraints.txt /app/backend && \
    mkdir -p /app/frontend/dist /app/runtime

WORKDIR /app/backend
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
