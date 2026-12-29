# Build context is the repository root: docker build -f services/api/Dockerfile .
FROM python:3.14-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN useradd --create-home --uid 10001 app
WORKDIR /app
COPY services/api/pyproject.toml services/api/pyproject.toml
COPY services/api/amocart_api services/api/amocart_api
RUN pip install --no-cache-dir ./services/api
# Legacy business logic reused by the adapter (ADR 006) and the bundled demo catalog.
COPY retrieval.py discovery.py product_catalog.py ./
COPY data/demo_catalog.json data/scene_products.json data/
USER app
EXPOSE 8000
HEALTHCHECK CMD python -c "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/healthz', timeout=3)"
CMD ["uvicorn", "amocart_api.main:app", "--factory", "--host", "0.0.0.0", "--port", "8000"]
