FROM python:3.13-slim
WORKDIR /pipeline
RUN pip install --no-cache-dir uv==0.13.0
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project
COPY src ./src
ENV PYTHONPATH=/pipeline/src PYTHONUNBUFFERED=1 NFLREADPY_CACHE_MODE=off
ENTRYPOINT ["/pipeline/.venv/bin/python", "-m", "nfl_pre_snap.bootstrap"]
