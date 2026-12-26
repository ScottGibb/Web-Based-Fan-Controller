"""FastAPI server for the fan controller."""

import os
import sys
from collections.abc import Callable
from contextlib import asynccontextmanager

import uvicorn
from fan_controller_mock import FanControllerMock
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from schemas import (
    DutyCycleRequest,
    DutyCycleResponse,
    RPMResponse,
    SetDutyCycleResponse,
    TemperatureResponse,
    VersionResponse,
)
from temperature import TemperatureUnavailable, read_temperature
from version_metadata import read_version


def create_app(controller, temperature_reader: Callable[[], float]):
    """Create the API with independent fan and temperature inputs."""

    @asynccontextmanager
    async def lifespan(_app):
        try:
            yield
        finally:
            # The GPIO implementation releases the pins on shutdown.
            close = getattr(controller, "close", None)
            if close is not None:
                close()

    metadata = VersionResponse(**read_version())
    print(metadata.model_dump_json(), flush=True)
    app = FastAPI(
        title="Fan Controller API", version=metadata.version, lifespan=lifespan
    )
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

    @app.get("/Version")
    def get_version() -> VersionResponse:
        """Return metadata captured for this backend build."""
        return metadata

    @app.get("/RPM")
    def get_rpm() -> RPMResponse:
        """Return the measured fan RPM."""
        try:
            return RPMResponse(RPM=controller.rpm)
        except Exception as exception:
            raise HTTPException(status_code=500, detail=str(exception)) from exception

    @app.get("/Temperature", responses={503: {"description": "Sensor unavailable"}})
    def get_temperature() -> TemperatureResponse:
        """Read the current temperature in degrees Celsius without changing the fan."""
        try:
            return TemperatureResponse(TemperatureC=temperature_reader())
        except TemperatureUnavailable as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

    @app.get("/DutyCycle")
    def get_duty_cycle() -> DutyCycleResponse:
        """Return the last duty cycle set by this controller, in percent."""
        try:
            return DutyCycleResponse(DutyCycle=controller.duty_cycle)
        except Exception as exception:
            raise HTTPException(status_code=500, detail=str(exception)) from exception

    @app.put("/DutyCycle")
    @app.post("/DutyCycle", include_in_schema=False)  # Existing web client.
    def set_duty_cycle(data: DutyCycleRequest) -> SetDutyCycleResponse:
        """Set the PWM duty cycle and return the accepted percentage."""
        try:
            controller.duty_cycle = data.DutyCycle
            return SetDutyCycleResponse(success=True, DutyCycle=data.DutyCycle)
        except Exception as exception:
            raise HTTPException(status_code=500, detail=str(exception)) from exception

    return app


def run_app(
    controller, temperature_reader: Callable[[], float], host="0.0.0.0", port=5000
):
    """Run the API with Uvicorn."""
    uvicorn.run(create_app(controller, temperature_reader), host=host, port=port)


def main():
    """Select the mock or GPIO implementation and start the API."""
    args = sys.argv[1:]
    if not args and os.getenv("MOCK"):
        args = [os.environ["MOCK"]]

    if args == ["mock"]:
        print("Using Mock Fan Controller")
        run_app(FanControllerMock(), lambda: 23.5)
    elif len(args) in (0, 2):
        # Only the Raspberry Pi needs the system lgpio bindings.
        from fan_controller import FanController

        host, port = (args[0], int(args[1])) if args else ("0.0.0.0", 5000)
        run_app(FanController(37, 35), read_temperature, host, port)
    else:
        raise SystemExit("Usage: app.py [mock | HOST PORT]")


if __name__ == "__main__":
    main()
