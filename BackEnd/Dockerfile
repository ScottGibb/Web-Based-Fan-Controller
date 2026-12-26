FROM ghcr.io/astral-sh/uv:0.14.0-python3.13-trixie-slim AS metadata
RUN apt-get update && apt-get install -y --no-install-recommends "git=1:2.47.*" \
    && rm -rf /var/lib/apt/lists/* \
    && git config --system --add safe.directory /checkout

# Private build-time source and Git history are mounted, never copied into the image.
RUN --mount=type=bind,source=.,target=/checkout \
    UV_PROJECT_ENVIRONMENT=/tmp/metadata-venv uv run --directory /checkout/BackEnd \
    --locked --no-cache src/version_metadata.py > /tmp/version.json \
    && rm -rf /tmp/metadata-venv

FROM ghcr.io/astral-sh/uv:0.14.0-python3.13-trixie-slim

WORKDIR /app

# Raspberry Pi OS provides the Python 3.13 GPIO bindings for ARM64.
ARG LGPIO_URL=https://archive.raspberrypi.com/debian/pool/main/l/lg-gpio
ARG LGPIO_VERSION=0.2.2-1~rpt1+trixie
RUN apt-get update && \
    apt-get install -y --no-install-recommends "python3=3.13.*" "curl=8.*" && \
    curl -fsSL "$LGPIO_URL/liblgpio1_${LGPIO_VERSION}_arm64.deb" -o /tmp/liblgpio1.deb && \
    curl -fsSL "$LGPIO_URL/python3-lgpio_${LGPIO_VERSION}_arm64.deb" -o /tmp/python3-lgpio.deb && \
    dpkg -i /tmp/liblgpio1.deb /tmp/python3-lgpio.deb && \
    rm -rf /tmp/*.deb /var/lib/apt/lists/*

COPY BackEnd/pyproject.toml BackEnd/uv.lock ./
RUN --mount=type=bind,source=BackEnd/vendor/commitment-info,target=/app/vendor/commitment-info \
    uv sync --locked --no-dev --no-cache

ENV PYTHONPATH=/usr/lib/python3/dist-packages
RUN .venv/bin/python -c "import lgpio; import importlib.util; assert importlib.util.find_spec('commitment_info') is None"

COPY BackEnd/src/*.py ./
COPY --from=metadata /tmp/version.json ./version.json
EXPOSE 5000
CMD [".venv/bin/python", "app.py"]
