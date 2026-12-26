"""Request and response models for the fan controller API."""

from typing import Annotated

from pydantic import BaseModel, Field, field_validator

DutyCyclePercent = Annotated[int, Field(ge=0, le=100)]


class DutyCycleRequest(BaseModel):
    """Requested fan duty cycle, in percent."""

    DutyCycle: DutyCyclePercent

    @field_validator("DutyCycle", mode="before")
    @classmethod
    def reject_boolean(cls, value):
        """Do not interpret a boolean as a duty cycle."""
        if isinstance(value, bool):
            # Pydantic converts ValueError, not TypeError, to a validation response.
            raise ValueError("DutyCycle must be an integer percentage")  # noqa: TRY004
        return value


class DutyCycleResponse(BaseModel):
    """Current PWM duty cycle, in percent."""

    DutyCycle: DutyCyclePercent


class SetDutyCycleResponse(DutyCycleResponse):
    """Confirmation of a successful duty cycle change."""

    success: bool


class RPMResponse(BaseModel):
    """Measured fan speed."""

    RPM: int | float


class TemperatureResponse(BaseModel):
    """Current DS18B20 reading in degrees Celsius."""

    TemperatureC: float


class VersionResponse(BaseModel):
    """Backend application release and Git revision."""

    version: str
    description: str
    commit_hash: str
    date: str
    author: str
