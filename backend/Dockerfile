# Production Dockerfile for SIEM Analytics Backend
FROM python:3.11-slim

# Prevent python from writing .pyc files and enable unbuffered streaming logs
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Install curl for container health monitoring
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install backend dependencies (including asyncpg for PostgreSQL)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend source tree into the container
COPY . .

# Expose backend API port
EXPOSE 8000

# Container healthcheck probing FastAPI health endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:8000/health || exit 1

# Production command: uvicorn server without development --reload
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
