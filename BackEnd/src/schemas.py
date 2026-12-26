"""Request and response models for the fan controller API."""

from typing import Annotated

from pydantic import BaseModel, Field, field_validator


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
