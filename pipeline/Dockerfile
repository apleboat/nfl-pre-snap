FROM python:3.13-slim
WORKDIR /pipeline
RUN pip install --no-cache-dir uv==0.13.0
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project
COPY src ./src
ENV PYTHONPATH=/pipeline/src PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 HOME=/tmp
# Compose overrides this with the ID that owns the download folder.
USER 1000:1000
ENTRYPOINT ["/pipeline/.venv/bin/python", "-m", "nfl_pre_snap.bootstrap"]
