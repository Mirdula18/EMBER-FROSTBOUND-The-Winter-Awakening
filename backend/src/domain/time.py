"""UTC time helpers shared by routes and repository."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta


def utc_now() -> datetime:
    return datetime.now(UTC)


def iso(value: datetime) -> str:
    return value.astimezone(UTC).isoformat().replace("+00:00", "Z")


def parse_iso(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))  # noqa: FURB162


def today_utc(value: datetime | None = None) -> str:
    return (value or utc_now()).date().isoformat()


def expires_at(days: int, value: datetime | None = None) -> int:
    return int(((value or utc_now()) + timedelta(days=days)).timestamp())
