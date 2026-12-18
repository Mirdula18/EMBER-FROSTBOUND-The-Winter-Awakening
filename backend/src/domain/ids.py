"""Server-side ULIDs for run ids (no third-party dependency)."""

from __future__ import annotations

import secrets
import time

# Crockford Base32 without I, L, O, U — matches validation.ULID_PATTERN.
ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"


def _encode(value: int, length: int) -> str:
    chars = ["0"] * length
    for index in range(length - 1, -1, -1):
        chars[index] = ALPHABET[value & 31]
        value >>= 5
    return "".join(chars)


def new_ulid() -> str:
    timestamp_ms = int(time.time() * 1000) & ((1 << 48) - 1)
    randomness = secrets.randbits(80)
    return _encode(timestamp_ms, 10) + _encode(randomness, 16)
