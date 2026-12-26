"""FastAPI server for the fan controller."""

import os
import sys
from contextlib import asynccontextmanager
from typing import Annotated

import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field, field_validator

from fan_controller_mock import FanControllerMock


class DutyCycleRequest(BaseModel):
    """Requested fan duty cycle, in percent."""

    DutyCycle: Annotated[int, Field(ge=0, le=100)]

    @field_validator("DutyCycle", mode="before")
    @classmethod
    def reject_boolean(cls, value):
        """Do not interpret a boolean as a duty cycle."""
        if isinstance(value, bool):
            # Pydantic converts ValueError, not TypeError, to a validation response.
            raise ValueError("DutyCycle must be an integer percentage")  # noqa: TRY004
        return value


class RPMResponse(BaseModel):
    """Measured fan speed."""

    RPM: int | float


class DutyCycleResponse(BaseModel):
    """Confirmation of a successful duty cycle change."""

    success: bool


def create_app(controller):
    """Create an API using the supplied real or mock fan controller."""

    @asynccontextmanager
    async def lifespan(_app):
        try:
            yield
        finally:
            # The GPIO implementation releases the pins on shutdown.
            close = getattr(controller, "close", None)
            if close is not None:
                close()

    app = FastAPI(title="Fan Controller API", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/", response_class=PlainTextResponse)
    def index():
        """Return the backend status message."""
        return "Fan Controller BackEnd"

    @app.get("/RPM")
    def get_rpm() -> RPMResponse:
        """Return the measured fan RPM."""
        try:
            return RPMResponse(RPM=controller.rpm)
        except Exception as exception:
            raise HTTPException(status_code=500, detail=str(exception)) from exception

    @app.post("/DutyCycle")
    def set_duty_cycle(data: DutyCycleRequest) -> DutyCycleResponse:
        """Apply the requested duty cycle after validating it."""
        try:
            controller.duty_cycle = data.DutyCycle
            return DutyCycleResponse(success=True)
        except Exception as exception:
            raise HTTPException(status_code=500, detail=str(exception)) from exception

    return app


def run_app(controller, host="0.0.0.0", port=5000):
    """Run the API with Uvicorn."""
    uvicorn.run(create_app(controller), host=host, port=port)


def main():
    """Select the mock or GPIO implementation and start the API."""
    args = sys.argv[1:]
    if not args and os.getenv("MOCK"):
        args = [os.environ["MOCK"]]

    if args == ["mock"]:
        print("Using Mock Fan Controller")
        run_app(FanControllerMock())
    elif len(args) in (0, 2):
        # Only the Raspberry Pi needs the system lgpio bindings.
        from fan_controller import FanController

        host, port = (args[0], int(args[1])) if args else ("0.0.0.0", 5000)
        run_app(FanController(37, 35), host, port)
    else:
        raise SystemExit("Usage: app.py [mock | HOST PORT]")


if __name__ == "__main__":
    main()
