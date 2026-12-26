"""Read a DS18B20 through the Linux w1_therm driver."""

import re
from pathlib import Path

W1_DEVICES = Path("/sys/bus/w1/devices")
DEVICE_ID = re.compile(r"28-[0-9a-f]{12}")


class TemperatureUnavailable(Exception):
    """The sensor did not provide a usable reading."""


def _parse_reading(payload: str) -> float:
    # With a failed CRC the second line can still contain a previous reading.
    match = re.fullmatch(
        r"(?P<data>(?:[0-9a-f]{2} ){8}(?P<crc>[0-9a-f]{2})) : crc=(?P=crc) YES\n"
        r"(?P=data) t=(?P<value>-?[0-9]{1,6})\n?",
        payload,
    )
    if not match:
        raise TemperatureUnavailable("Invalid DS18B20 reading or failed CRC")

    data = bytes.fromhex(match["data"])
    millidegrees = int(match["value"])
    # Mirror w1_therm's optional power-up check without rejecting a real 85 °C.
    if not any(data) or (data[6] == 0x0C and millidegrees == 85000):
        raise TemperatureUnavailable("Incomplete DS18B20 conversion")
    if not -55000 <= millidegrees <= 125000:
        raise TemperatureUnavailable("DS18B20 reading outside sensor range")
    return millidegrees / 1000


def read_temperature() -> float:
    """Read the single DS18B20 on the 1-Wire bus in degrees Celsius."""
    try:
        sensors = [d for d in W1_DEVICES.iterdir() if DEVICE_ID.fullmatch(d.name)]
        if len(sensors) != 1:
            raise TemperatureUnavailable("Expected exactly one DS18B20 sensor")
        payload = (sensors[0] / "w1_slave").read_text(encoding="ascii")
    except (OSError, UnicodeError) as exc:
        raise TemperatureUnavailable("Cannot read DS18B20 sensor") from exc

    return _parse_reading(payload)
