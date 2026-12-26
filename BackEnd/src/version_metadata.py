"""Read the backend's Git version metadata or its baked container snapshot."""

import json
import tomllib
from pathlib import Path


def capture_version() -> dict[str, str]:
    """Read the application checkout and the backend project version."""
    from commitment_info import get_metadata

    backend = Path(__file__).resolve().parents[1]
    snapshot = get_metadata(backend.parent, untracked="BackEnd/src")
    with (backend / "pyproject.toml").open("rb") as project:
        version = tomllib.load(project)["project"]["version"]
    return {
        "version": version,
        "description": snapshot.description,
        "commit_hash": snapshot.commit_hash,
        "date": snapshot.date,
        "author": snapshot.author,
    }


def read_version() -> dict[str, str]:
    """Read the container's metadata JSON or the live developer checkout."""
    baked = Path(__file__).with_name("version.json")
    if baked.is_file():
        return json.loads(baked.read_text(encoding="utf-8"))
    return capture_version()


if __name__ == "__main__":
    print(json.dumps(capture_version()))
