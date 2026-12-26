# Web Based Fan Controller

[![MegaLinter](https://github.com/ScottGibb/Web-Based-Fan-Controller/actions/workflows/mega-linter.yaml/badge.svg?branch=main)](https://github.com/ScottGibb/Web-Based-Fan-Controller/actions/workflows/mega-linter.yaml)
[![Build](https://github.com/ScottGibb/Web-Based-Fan-Controller/actions/workflows/Build.yml/badge.svg?branch=main)](https://github.com/ScottGibb/Web-Based-Fan-Controller/actions/workflows/Build.yml)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)

<center>
<img src="docs/Languages_And_Tools.png" alt="Project tools include Python, FastAPI, React, Bun, NGINX, Docker, Docker Compose and GitHub Actions.">
</center>

## Summary

A TypeScript React dashboard built with Bun and Vite shows RPM, temperature, duty cycle and frontend/backend versions via a FastAPI backend. NGINX serves the frontend; Docker Compose runs both services on a Raspberry Pi.

## Dashboard

![Desktop fan dashboard with RPM and temperature history](docs/react-dashboard-desktop.png)

[Mobile view](docs/react-dashboard-mobile.png) · [Settings and version information](docs/react-dashboard-settings.png)

## Architecture

The architecture of the system is as follows:

<center>
<img src="docs/System-Architecture.png" alt="A browser on the local network connects to NGINX and to FastAPI running on Uvicorn in separate containers on a Raspberry Pi. The Pi controls fan speed with PWM and reads fan RPM through GPIO.">
</center>

## Installation

Run `nix develop` for the pinned Python, uv, Bun and Docker CLI tools.

### Update Pins

Firstly, navigate to the `BackEnd/src` directory and open the `app.py` file. In this file you will need to update the constructor of FanController to the pins you have connected the fan to. The pin number should be the BCM pin number.

Once this is completed, save the file and close it.

### Run the backend with uv

Initialise the private version-info submodule using an authorised checkout:

```bash
git submodule update --init --recursive
```

From `BackEnd`, run the mock API on port 5000 without GPIO hardware. uv installs the versions in `uv.lock` and rejects an outdated lockfile.

```bash
uv run --locked src/app.py mock
```

Open `http://localhost:5000/docs` (port 5002 with Compose) to try the API. Use `GET /RPM` to read the measured fan speed and `GET /DutyCycle` to read the last commanded percentage. `PUT /DutyCycle` accepts an integer from 0 to 100 and returns the new setting.

The backend logs its release and Git revision on startup. `GET /Version`
returns this metadata as JSON.
Container builds embed only the generated JSON, not the private library or Git history.

After changing dependencies in `pyproject.toml`, run `uv lock` and commit both files. The ARM64 Docker image installs the Raspberry Pi GPIO bindings separately.

### DS18B20 temperature sensor

Enable 1-Wire on the Pi and connect one DS18B20. `GET /Temperature` returns the reading in degrees Celsius without changing fan speed. If the backend detects zero or multiple probes, or the reading fails validation, it returns HTTP 503. Mock mode returns `{"TemperatureC":23.5}`.

The dashboard starts sampling RPM and temperature when you open the page.
Both charts show the same rolling 60 seconds, with one poll per second.
A slow or unavailable sensor leaves gaps in its own chart. Reloading starts
both histories again.

### Build and run with Docker Compose

From the repository root of a Git clone with the submodule initialised,
start both services on a 64-bit Raspberry Pi with GPIO access:

```bash
VITE_GIT_REVISION="$(git rev-parse HEAD)" docker compose up -d --build
```

For a mock run on ARM64 without privileged access, use the same override as CI:

```bash
VITE_GIT_REVISION="$(git rev-parse HEAD)" MOCK=mock \
  docker compose -f docker-compose.yml -f .github/compose.ci.yaml up -d --build
```

Open `http://server-ip:5001` for the frontend. The backend is published on port 5002. The browser uses the frontend hostname and API port 5002 by default.

### Frontend development

From `FrontEnd` with the local mock backend running:

```bash
bun install --frozen-lockfile
VITE_GIT_REVISION="$(git rev-parse HEAD)" VITE_FAN_API_URL=http://localhost:5000 \
  bun run dev -- --port 5001
```

Use `bun run typecheck` to check TypeScript and `bun run build` for the production bundle. The optional `VITE_FAN_API_URL` Docker build argument overrides the default API base URL when services run on different hosts.

**Settings & info** shows each component's version and Git revision. Vite embeds the optional `VITE_GIT_REVISION` environment variable at build time.
CI and release builds pass the exact checkout SHA; if no valid revision is
provided, the dialog shows `Unavailable`. The backend reports its own revision
through `GET /Version`.

## Continuous Integration

### Build

The [Build workflow](.github/workflows/Build.yml) runs on pull requests to `main` and pushes to `main`. A GitHub-hosted ARM64 runner builds both services once with Docker Compose. It checks the frontend, reads the mock fan speed from `/RPM`, verifies numeric and string duty cycles and rejects invalid inputs. It also checks the OpenAPI schema and browser CORS preflight. The Chromium browser tests exercise the dashboard with the mock API. The job prints service logs on failure and always removes the stack.

Backend build/release CI requires a `PAT` Actions secret with read access
to the private commitment-info repository.

CI sets `MOCK=mock` and uses a [Compose override](.github/compose.ci.yaml) to disable privileged access and automatic restarts. No Raspberry Pi is required.

### MegaLinter

The [MegaLinter workflow](.github/workflows/mega-linter.yaml) checks pushes and pull requests to `main`. The [configuration](.mega-linter.yaml) enables Ruff for Python linting and formatting, Stylelint, Biome for TypeScript/TSX, HTMLHint, ShellCheck, Hadolint, Actionlint, markdownlint and yamllint.

## Releases

Release Please manages independent backend (`backend-vX.Y.Z`) and frontend
(`frontend-vX.Y.Z`) releases. Download the matching Docker archive from
GitHub Releases and import it with `docker load -i <archive.tar.gz>`
(backend ARM64; frontend ARM64/AMD64).

## Useful Links

- [FastAPI](https://fastapi.tiangolo.com/)
- [React](https://react.dev/)
- [Bun](https://bun.com/)
- [Docker](https://www.docker.com/)
