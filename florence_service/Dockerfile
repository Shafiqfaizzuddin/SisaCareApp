FROM python:3.11-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HF_HOME=/models/huggingface

WORKDIR /app
COPY requirements.txt /app/florence_service/requirements.txt
RUN python -m pip install --no-cache-dir \
        torch==2.9.1 torchvision==0.24.1 \
        --index-url https://download.pytorch.org/whl/cu128 && \
    python -m pip install --no-cache-dir -r /app/florence_service/requirements.txt
COPY *.py /app/florence_service/
COPY config.json /app/florence_service/config.json

EXPOSE 8765
CMD ["python", "-m", "florence_service.run"]
