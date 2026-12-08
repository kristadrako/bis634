"""Download historical Cirium flight status for the California–Tokyo routes."""

import argparse
from collections import Counter
from datetime import date, datetime, time, timedelta, timezone
from getpass import getpass
import json
from pathlib import Path
import sys
from tempfile import NamedTemporaryFile
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

API_ROOT = "https://api.sky.cirium.com/v1/flights/historical-status"
RAW_DIR = Path(__file__).resolve().parent / "data" / "raw" / "cirium"
ROUTES = (("SFO", "HND"), ("HND", "SFO"), ("SFO", "NRT"), ("NRT", "SFO"),
          ("LAX", "HND"), ("HND", "LAX"), ("LAX", "NRT"), ("NRT", "LAX"))
ORIGIN_ZONES = {"SFO": "America/Los_Angeles", "LAX": "America/Los_Angeles",
                "HND": "Asia/Tokyo", "NRT": "Asia/Tokyo"}
START = date(2025, 6, 1)
END = date(2025, 8, 31)
QUERY = urlencode({"hourOfDay": 0, "numHours": 24, "utc": "true",
                   "codeType": "IATA", "nonstopOnly": "true"})


def utc_days(origin):
    """Return all UTC days that overlap the local departure-date range."""
    zone = ZoneInfo(ORIGIN_ZONES[origin])
    start = datetime.combine(START, time.min, zone).astimezone(timezone.utc)
    end = datetime.combine(END + timedelta(days=1), time.min, zone).astimezone(timezone.utc)
    current = start.date()
    last = (end - timedelta(microseconds=1)).date()
    while current <= last:
        yield current
        current += timedelta(days=1)


def flight_rows(payload):
    rows = payload.get("flightStatuses") if isinstance(payload, dict) else None
    if not isinstance(rows, list) or any(not isinstance(row, dict) for row in rows):
        raise ValueError("Expected a Cirium response with a flightStatuses list.")
    return rows


def download_day(origin, destination, day, token):
    path = RAW_DIR / f"{origin}-{destination}" / f"{day}.json"
    if path.is_file():
        return flight_rows(json.loads(path.read_bytes())), False

    url = (f"{API_ROOT}/departure-airport/{origin}/arrival-airport/{destination}"
           f"/departure-date/{day}?{QUERY}")
    request = Request(url, headers={"Authorization": token, "Accept": "application/json"})
    label = f"{origin} → {destination}, {day} UTC"
    try:
        with urlopen(request, timeout=30) as response:
            contents = response.read()
    except HTTPError as error:
        hints = {
            401: "Check that the Cirium Sky API token is active.",
            403: "Check Historical Flight Status access and your request quota.",
            429: "The API rate limit was reached. Retry later to resume.",
        }
        hint = hints.get(error.code, "Check the request or retry later.")
        if error.code == 403:
            try:
                with error:
                    code = json.loads(error.read(8192))["error"]["code"]
            except (OSError, ValueError, KeyError, TypeError):
                code = None
            if code == "quota_exceeded":
                hint = "Cirium reported quota_exceeded. Check your quota in My Cirium before resuming."
            elif code == "unauthorized":
                hint = "Cirium reported unauthorized. Check that this token has Historical Flight Status access."
        raise ValueError(f"{label}: HTTP {error.code}. {hint}") from None
    except (URLError, TimeoutError):
        raise ValueError(f"{label}: could not reach Cirium. Retry to resume.") from None

    rows = flight_rows(json.loads(contents))
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, prefix=".download-", delete=False) as temporary:
        try:
            temporary.write(contents)
            temporary.close()
            Path(temporary.name).replace(path)
        finally:
            Path(temporary.name).unlink(missing_ok=True)
    return rows, True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    routes = parser.add_mutually_exclusive_group()
    routes.add_argument("--all", action="store_true", help="download all eight directions")
    routes.add_argument("--route", choices=["-".join(pair) for pair in ROUTES],
                        help="download just one direction for the full season")
    args = parser.parse_args()
    selected_routes = ROUTES if args.all else [tuple(args.route.split("-"))] if args.route else []
    jobs = [
        (origin, destination, day)
        for origin, destination in selected_routes
        for day in utc_days(origin)
    ] if selected_routes else [("SFO", "HND", START)]
    missing = sum(not (RAW_DIR / f"{origin}-{destination}" / f"{day}.json").is_file()
                  for origin, destination, day in jobs)
    if missing and not sys.stdin.isatty():
        parser.exit(1, "Run this in an interactive terminal to enter the API token securely.\n")
    print(f"{len(jobs)} route-days requested, up to {missing} new API calls.", flush=True)
    token = getpass("Cirium Sky API token (hidden): ").strip() if missing else ""
    if missing and not token:
        parser.exit(1, "An API token is required.\n")

    records = Counter()
    downloaded = 0
    try:
        for origin, destination, day in jobs:
            rows, fetched = download_day(origin, destination, day, token)
            records[origin, destination] += len(rows)
            downloaded += fetched
            if not selected_routes:
                statuses = Counter(row.get("status", "unknown") for row in rows)
                with_gate_times = sum(
                    bool(times.get("scheduledGateArrival") and times.get("actualGateArrival"))
                    for row in rows for times in [row.get("operationalTimes") or {}]
                )
                print(f"Status counts: {dict(statuses)}. Both gate-arrival times: {with_gate_times}.")
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\nSaved files are kept. After the issue is resolved, rerun the same command to resume.\n")

    for (origin, destination), count in records.items():
        print(f"{origin} → {destination}: {count} raw records")
    print(f"Saved {downloaded} new response files under {RAW_DIR}.")


if __name__ == "__main__":
    main()
