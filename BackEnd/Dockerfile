FROM ghcr.io/astral-sh/uv:0.13.9-python3.13-trixie-slim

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

COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-cache

ENV PYTHONPATH=/usr/lib/python3/dist-packages
RUN .venv/bin/python -c "import lgpio"

COPY src/*.py ./
EXPOSE 5000
CMD [".venv/bin/python", "app.py"]
