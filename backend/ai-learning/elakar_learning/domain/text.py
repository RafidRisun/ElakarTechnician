"""Merge native, scanned and visual text without duplicating lines."""

import difflib


def normalize(text):
    return " ".join(text.split()).casefold()


def combine(native, scanned):
    native_lines = [normalize(line) for line in native.splitlines() if line.strip()]
    additions = []
    for line in scanned.splitlines():
        value = normalize(line)
        if value and not any(
            value in other or difflib.SequenceMatcher(None, value, other).ratio() > 0.82
            for other in native_lines
        ):
            additions.append(line.strip())
    return "\n".join([native.strip(), *additions]).strip()
