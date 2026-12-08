"""Prepare the complete San Francisco to Haneda snapshot for local analysis."""

from collections import Counter
import csv
from datetime import datetime
import hashlib
import io
import json
from zoneinfo import ZoneInfo

from flight_analysis import DAYS, OUTPUT_FIELDS, WINDOWS
from retrieve_cirium import END, RAW_DIR, START, flight_rows, utc_days

ROUTE = "SFO-HND"
SNAPSHOT = RAW_DIR / "local-dashboard" / ROUTE
SOURCE = "https://developer.cirium.com/apis/cirium-sky-api/historical-flight-status"
ORIGIN_ZONE = ZoneInfo("America/Los_Angeles")
STATUSES = {"L": "completed", "C": "canceled", "D": "diverted"}


def utc_timestamp(times, field):
    stamp = (times.get(field) or {}).get("dateUtc")
    if not stamp:
        return None
    parsed = datetime.fromisoformat(stamp.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        raise ValueError(f"Expected a time zone on {field}")
    return parsed


def prepare():
    paths = [RAW_DIR / ROUTE / f"{day}.json" for day in utc_days("SFO")]
    missing = sum(not path.is_file() for path in paths)
    if missing:
        raise ValueError(f"{ROUTE} is missing {missing} of {len(paths)} route-day files")

    flights = {}
    exclusions = Counter()
    raw_count = 0
    for path in paths:
        for row in flight_rows(json.loads(path.read_bytes())):
            raw_count += 1
            if (row.get("departureAirportFsCode"), row.get("arrivalAirportFsCode")) != ("SFO", "HND"):
                exclusions["other_route"] += 1
                continue
            times = row.get("operationalTimes") or {}
            departure = utc_timestamp(times, "scheduledGateDeparture")
            if departure is None:
                exclusions["missing_scheduled_departure"] += 1
                continue
            local = departure.astimezone(ORIGIN_ZONE)
            if not START <= local.date() <= END:
                exclusions["outside_local_departure_dates"] += 1
                continue
            status = STATUSES.get(row["status"])
            if status is None:
                exclusions["unresolved_flight_status"] += 1
                continue
            flight_id = row.get("flightId")
            carrier = row.get("operatingCarrierFsCode")
            number = row.get("flightNumber")
            if flight_id is None or not carrier or not number:
                exclusions["missing_flight_identity"] += 1
                continue
            expected = utc_timestamp(times, "scheduledGateArrival") if status == "completed" else None
            actual = utc_timestamp(times, "actualGateArrival") if status == "completed" else None
            delay = (actual - expected).total_seconds() / 60 if expected and actual else None
            record = {
                "record_id": hashlib.sha256(f"cirium:{flight_id}".encode()).hexdigest(),
                "service_date": local.date().isoformat(),
                "origin": "SFO", "destination": "HND",
                "carrier": carrier, "flight_number": str(number),
                "scheduled_departure_minute": local.hour * 60 + local.minute,
                "weekday": DAYS[local.weekday()], "departure_window": WINDOWS[local.hour // 6],
                "status": status, "arrival_delay_min": delay,
            }
            if flight_id in flights:
                if flights[flight_id] != record:
                    raise ValueError("Cirium returned conflicting records for the same flight ID")
                exclusions["duplicate_flight_id"] += 1
            else:
                flights[flight_id] = record

    rows = sorted(flights.values(), key=lambda row: (row["service_date"], row["record_id"]))
    if not rows or raw_count != len(rows) + sum(exclusions.values()):
        raise ValueError("The Haneda records failed the cleaning count check")

    buffer = io.StringIO(newline="")
    writer = csv.DictWriter(buffer, fieldnames=OUTPUT_FIELDS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    contents = buffer.getvalue().encode()
    checksum = hashlib.sha256(contents).hexdigest()
    manifest = {
        "dataset_version": f"cirium-sfo-hnd-2025-06-08-v1-{checksum[:12]}",
        "source_title": "Cirium Historical Flight Status",
        "source_url": SOURCE,
        "scope": {"origin": "SFO", "destination": "HND", "year": 2025, "months": [6, 7, 8]},
        "local_pilot": True,
        "utc_route_days": len(paths),
        "raw_records": raw_count,
        "included": len(rows),
        "exclusions": dict(exclusions),
        "status_counts": dict(Counter(row["status"] for row in rows)),
        "processed_sha256": checksum,
    }
    SNAPSHOT.mkdir(parents=True, exist_ok=True)
    (SNAPSHOT / "flights.csv").write_bytes(contents)
    (SNAPSHOT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Prepared {len(rows)} records for the local {ROUTE} dashboard.")


if __name__ == "__main__":
    prepare()
