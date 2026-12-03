"""Clean the local BTS snapshots and analyze nonstop domestic routes."""

import argparse
from collections import Counter, defaultdict
import csv
from datetime import date, timedelta
import hashlib
from io import StringIO, TextIOWrapper
import json
import math
from pathlib import Path
from random import Random
from statistics import mean, quantiles
from zipfile import BadZipFile, ZipFile

ROOT = Path(__file__).resolve().parent
SOURCE = "https://transtats.bts.gov/PREZIP/"
MONTHS = (6, 7, 8)
DEFAULT_ROUTE = "SFO-ORD"
PROCESSED = ROOT / "data" / "processed"
AIRPORTS = {
    "SFO": "San Francisco", "ORD": "Chicago", "BOS": "Boston", "AUS": "Austin",
    "LAX": "Los Angeles", "JFK": "New York JFK", "LGA": "New York LaGuardia",
    "EWR": "Newark",
    "DCA": "Washington Reagan", "IAD": "Washington Dulles", "BDL": "Hartford Bradley",
}
ROUTE_SNAPSHOTS = {
    f"{origin}-{destination}": PROCESSED / f"{origin.lower()}-{destination.lower()}"
    for origin in AIRPORTS for destination in AIRPORTS if origin != destination
}
ROUTE_SNAPSHOTS[DEFAULT_ROUTE] = PROCESSED
DAYS = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
WINDOWS = ("00-06", "06-12", "12-18", "18-24")
FIELDS = (
    "FlightDate", "Reporting_Airline", "Flight_Number_Reporting_Airline",
    "Origin", "Dest", "CRSDepTime", "ArrDelay", "Cancelled", "Diverted",
)
OUTPUT_FIELDS = (
    "record_id", "service_date", "origin", "destination", "carrier",
    "flight_number", "scheduled_departure_minute", "weekday",
    "departure_window", "status", "arrival_delay_min",
)
MIN_FLIGHTS = 20


def sha256_file(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def normalize(row, month, diagnostics):
    day, carrier, number, origin, destination, hhmm, delay, canceled, diverted = (
        row[field].strip() for field in FIELDS
    )
    try:
        service_date = date.fromisoformat(day)
    except ValueError:
        return None, "invalid_service_date"
    if (service_date.year, service_date.month) != (2025, month):
        return None, "outside_expected_month"
    if not carrier or not number.isascii() or not number.isdigit():
        return None, "invalid_key"
    if not hhmm.isascii() or not hhmm.isdigit() or len(hhmm) > 4:
        return None, "invalid_departure_time"
    hour, minute = divmod(int(hhmm), 100)
    if (hour, minute) == (24, 0):
        diagnostics["midnight_2400"] += 1
        hour = 0
    if hour >= 24 or minute >= 60:
        return None, "invalid_departure_time"
    try:
        flags = float(canceled), float(diverted)
    except ValueError:
        return None, "invalid_status"
    if any(flag not in (0, 1) for flag in flags):
        return None, "invalid_status"
    try:
        parsed_delay = float(delay) if delay else None
        if parsed_delay is not None and not math.isfinite(parsed_delay):
            raise ValueError
    except ValueError:
        diagnostics["malformed_arrival_delay"] += 1
        parsed_delay = None
    key = (service_date, carrier, number, origin, destination, hour * 60 + minute)
    # Preserve malformed text for duplicate/conflict detection.
    return (key, flags, parsed_delay, delay if delay and parsed_delay is None else ""), None


def clean(route=DEFAULT_ROUTE):
    snapshots = clean_routes((route,))
    if route not in snapshots:
        raise ValueError(f"{route}: no usable flights found in the BTS archives")
    return snapshots[route]


def clean_routes(routes):
    """Read each raw archive once, retaining groups for the requested routes."""
    routes = tuple(routes)
    unknown = set(routes) - ROUTE_SNAPSHOTS.keys()
    if unknown:
        raise ValueError(f"Unsupported routes: {', '.join(sorted(unknown))}")
    by_pair = {tuple(route.split("-")): route for route in routes}
    groups = {route: defaultdict(set) for route in routes}
    exclusions = {route: Counter() for route in routes}
    diagnostics = {route: Counter() for route in routes}
    raw_month_counts = {route: {} for route in routes}
    sources = {}
    for month in MONTHS:
        path = ROOT / "data" / "raw" / (
            f"On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2025_{month}.zip"
        )
        sources[str(month)] = {"file": path.name, "sha256": sha256_file(path)}
        route_counts = Counter()
        input_count = malformed = 0
        with ZipFile(path) as archive:
            members = [name for name in archive.namelist() if name.lower().endswith(".csv")]
            if len(members) != 1:
                raise ValueError(f"{path.name}: expected one CSV, found {len(members)}")
            with archive.open(members[0]) as member:
                reader = csv.reader(TextIOWrapper(member, encoding="utf-8-sig"))
                header = [field.strip() for field in next(reader, [])]
                missing = set(FIELDS) - set(header)
                if missing:
                    raise ValueError(f"{path.name}: missing columns {sorted(missing)}")
                indices = [header.index(field) for field in FIELDS]
                origin_index, dest_index = header.index("Origin"), header.index("Dest")
                required_length = max(indices) + 1
                for row in reader:
                    if not row:
                        continue
                    input_count += 1
                    if len(row) < required_length:
                        malformed += 1
                        continue
                    route = by_pair.get((row[origin_index].strip(), row[dest_index].strip()))
                    if route is None:
                        continue
                    route_counts[route] += 1
                    fields = dict(zip(FIELDS, (row[index] for index in indices)))
                    normalized, reason = normalize(fields, month, diagnostics[route])
                    if reason:
                        exclusions[route][reason] += 1
                        continue
                    key, *values = normalized
                    values = tuple(values)
                    if values in groups[route][key]:
                        exclusions[route]["exact_duplicate"] += 1
                    groups[route][key].add(values)
        for route in routes:
            raw_month_counts[route][str(month)] = {"input": input_count, "route": route_counts[route]}
            exclusions[route]["other_route"] += input_count - malformed - route_counts[route]
            if malformed:
                exclusions[route]["malformed_row"] += malformed

    snapshots = {}
    for route in routes:
        flights, manifest = finalize_snapshot(
            route, groups[route], exclusions[route], diagnostics[route],
            raw_month_counts[route], sources,
        )
        if flights:
            snapshots[route] = flights, manifest
    return snapshots


def finalize_snapshot(route, groups, exclusions, diagnostics, raw_month_counts, sources):
    route_origin, route_destination = route.split("-")
    flights = []
    for key, versions in groups.items():
        if len(versions) > 1:
            exclusions["conflicting_key"] += len(versions)
            diagnostics["conflicting_groups"] += 1
            continue
        service_date, carrier, number, origin, destination, minute = key
        (canceled, diverted), delay, _ = next(iter(versions))
        status = "canceled" if canceled else "diverted" if diverted else "completed"
        if status != "completed":
            delay = None
        elif delay is None:
            diagnostics["completed_missing_arrival_delay"] += 1
        record_id = hashlib.sha256(
            json.dumps([service_date.isoformat(), *key[1:]]).encode()
        ).hexdigest()
        flights.append(dict(zip(OUTPUT_FIELDS, (
            record_id, service_date.isoformat(), origin, destination, carrier, number,
            minute, DAYS[service_date.weekday()], WINDOWS[minute // 360], status, delay,
        ))))
    flights.sort(key=lambda row: (row["service_date"], row["record_id"]))
    raw_n = sum(counts["input"] for counts in raw_month_counts.values())
    if len(flights) + sum(exclusions.values()) != raw_n:
        raise ValueError("Cleaning counts do not reconcile")
    delays = [row["arrival_delay_min"] for row in flights if row["arrival_delay_min"] is not None]
    manifest = {
        "source_title": "BTS Reporting Carrier On-Time Performance (1987-present)",
        "source_url": SOURCE,
        "sources": sources,
        "retrieval_date": None,
        "scope": {"origin": route_origin, "destination": route_destination, "year": 2025, "months": MONTHS},
        "cleaning_rule_version": 1,
        "raw_by_month": raw_month_counts,
        "included": len(flights),
        "exclusions": dict(exclusions),
        "diagnostics": dict(diagnostics),
        "status_counts": dict(Counter(row["status"] for row in flights)),
        "arrival_delay_range": [min(delays), max(delays)] if delays else None,
    }
    return flights, manifest


def cell_summary(flights, threshold, include_cancellations):
    statuses = Counter(row["status"] for row in flights)
    delays = [row["arrival_delay_min"] for row in flights if row["arrival_delay_min"] is not None]
    cancellations = statuses["canceled"] if include_cancellations else 0
    eligible = len(delays) + cancellations
    if threshold == "under15":
        late = sum(0 < delay < 15 for delay in delays)
    elif threshold == "all":
        late = sum(delay > 0 for delay in delays)
    else:
        late = sum(delay >= threshold for delay in delays)
    events = late + cancellations
    return {
        "scheduled_n": len(flights),
        "eligible_n": eligible,
        "event_n": events,
        "canceled_n": statuses["canceled"],
        "diverted_n": statuses["diverted"],
        "missing_delay_n": statuses["completed"] - len(delays),
        "rate": events / eligible if eligible >= MIN_FLIGHTS else None,
    }


def daily_counts(flights, threshold, include_cancellations):
    by_date = defaultdict(list)
    for row in flights:
        by_date[row["service_date"]].append(row)
    return {
        day: (summary["event_n"], summary["eligible_n"])
        for day, rows in by_date.items()
        for summary in [cell_summary(rows, threshold, include_cancellations)]
    }


def weekday_dates(weekday):
    start = date(2025, 6, 1)
    end = date(2025, 9, 1)
    return [
        day.isoformat()
        for offset in range((end - start).days)
        for day in [start + timedelta(days=offset)]
        if DAYS[day.weekday()] == weekday
    ]


def bootstrap(a_daily, b_daily, a_day, b_day):
    if any(sum(n > 0 for _, n in counts.values()) < 6 for counts in (a_daily, b_daily)):
        return None, 0
    a_dates, b_dates = weekday_dates(a_day), weekday_dates(b_day)
    rng = Random(42)
    draws = []
    for _ in range(1000):
        a_sample = rng.choices(a_dates, k=len(a_dates))
        b_sample = a_sample if a_day == b_day else rng.choices(b_dates, k=len(b_dates))
        a_events, a_n = map(sum, zip(*(a_daily.get(day, (0, 0)) for day in a_sample)))
        b_events, b_n = map(sum, zip(*(b_daily.get(day, (0, 0)) for day in b_sample)))
        if a_n and b_n:
            draws.append(100 * (b_events / b_n - a_events / a_n))
    if len(draws) < 900:
        return None, len(draws)
    percentiles = quantiles(draws, n=200, method="inclusive")
    return [percentiles[4], percentiles[194]], len(draws)


def compare(a, b, a_day, b_day, threshold, include_cancellations):
    a_summary = cell_summary(a, threshold, include_cancellations)
    b_summary = cell_summary(b, threshold, include_cancellations)
    difference = interval = None
    valid_draws = 0
    if a_summary["rate"] is not None and b_summary["rate"] is not None:
        difference = 100 * (b_summary["rate"] - a_summary["rate"])
        interval, valid_draws = bootstrap(
            daily_counts(a, threshold, include_cancellations),
            daily_counts(b, threshold, include_cancellations),
            a_day, b_day,
        )
    return {
        "threshold": threshold,
        "outcome": "delay_or_cancel" if include_cancellations else "delay",
        "a": a_summary,
        "b": b_summary,
        "difference_pp": difference,
        "ci95_pp": interval,
        "bootstrap_valid_draws": valid_draws,
    }


def prediction(flights, carrier=None):
    by_carrier = defaultdict(list)
    by_cell = defaultdict(list)
    for row in flights:
        delay = row["arrival_delay_min"]
        if row["service_date"] < "2025-08-01" and delay is not None:
            event = int(delay >= 15)
            by_carrier[row["carrier"]].append(event)
            by_cell[row["carrier"], row["departure_window"]].append(event)
    training = [event for outcomes in by_carrier.values() for event in outcomes]
    if not training:
        raise ValueError("No eligible training flights in June–July")
    overall = mean(training)
    baseline_rates = {key: mean(values) for key, values in by_carrier.items()
                      if len(values) >= MIN_FLIGHTS}
    expanded_rates = {key: mean(values) for key, values in by_cell.items()
                      if len(values) >= MIN_FLIGHTS}
    scored = defaultdict(list)
    fallbacks = Counter()
    for row in flights:
        delay = row["arrival_delay_min"]
        code, window = row["carrier"], row["departure_window"]
        if row["service_date"] < "2025-08-01" or delay is None:
            continue
        if carrier is not None and code != carrier:
            continue
        baseline = baseline_rates.get(code, overall)
        expanded = expanded_rates.get((code, window), baseline)
        fallbacks["baseline_to_overall"] += code not in baseline_rates
        fallbacks["expanded_to_baseline"] += (code, window) not in expanded_rates
        scored[window].append((int(delay >= 15), baseline, expanded))
    test = [row for rows in scored.values() for row in rows]
    baseline_brier = expanded_brier = None
    if len(test) >= MIN_FLIGHTS:
        baseline_brier = mean((base - event) ** 2 for event, base, _ in test)
        expanded_brier = mean((extra - event) ** 2 for event, _, extra in test)
    by_window = {}
    for window in WINDOWS:
        rows = scored[window]
        rates = [mean(values) for values in zip(*rows)] if rows else [None, None, None]
        by_window[window] = {
            "test_n": len(rows), "observed_rate": rates[0],
            "baseline_mean": rates[1], "expanded_mean": rates[2],
        }
    return {
        "train_months": ["2025-06", "2025-07"],
        "test_month": "2025-08",
        "threshold": 15,
        "test_n": len(test),
        "baseline_brier": baseline_brier,
        "expanded_brier": expanded_brier,
        "brier_delta": expanded_brier - baseline_brier if baseline_brier is not None else None,
        "fallback_counts": dict(fallbacks),
        "by_window": by_window,
    }


def write_snapshot(route, flights, manifest):
    buffer = StringIO(newline="")
    writer = csv.DictWriter(buffer, fieldnames=OUTPUT_FIELDS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(flights)
    csv_bytes = buffer.getvalue().encode("utf-8")
    checksum = hashlib.sha256(csv_bytes).hexdigest()
    manifest = {**manifest, "processed_sha256": checksum,
                "dataset_version": f"bts-{route.lower()}-2025-06-08-v1-{checksum[:12]}"}
    output = ROUTE_SNAPSHOTS[route]
    output.mkdir(parents=True, exist_ok=True)
    (output / "flights.csv").write_bytes(csv_bytes)
    (output / "manifest.json").write_text(json.dumps(manifest, indent=2, allow_nan=False) + "\n",
                                           encoding="utf-8")
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--carrier", default="UA", help="reporting carrier (default: UA)")
    parser.add_argument("--a-day", default="Mon", choices=DAYS)
    parser.add_argument("--a-window", default="06-12", choices=WINDOWS)
    parser.add_argument("--b-day", default="Mon", choices=DAYS)
    parser.add_argument("--b-window", default="18-24", choices=WINDOWS)
    route_options = parser.add_mutually_exclusive_group()
    route_options.add_argument("--route", choices=ROUTE_SNAPSHOTS, default=DEFAULT_ROUTE)
    route_options.add_argument("--all-routes", action="store_true", help="regenerate dashboard snapshots")
    parser.add_argument("--threshold", type=int, choices=(15, 30, 60), default=15)
    parser.add_argument("--include-cancellations", action="store_true")
    args = parser.parse_args()
    a_key = args.a_day, args.a_window
    b_key = args.b_day, args.b_window
    if not args.all_routes and a_key == b_key:
        parser.error("Choose different A and B cells")
    try:
        if args.all_routes:
            for route, (flights, manifest) in clean_routes(ROUTE_SNAPSHOTS).items():
                write_snapshot(route, flights, manifest)
                print(f"{route}: {len(flights):,} cleaned flights")
            return
        flights, manifest = clean(args.route)
        cell_rows = defaultdict(list)
        carriers = Counter(row["carrier"] for row in flights)
        if args.carrier not in carriers:
            parser.error(f"Unknown carrier {args.carrier}. Available: {', '.join(sorted(carriers))}")
        for row in flights:
            if row["carrier"] == args.carrier:
                cell_rows[row["weekday"], row["departure_window"]].append(row)
        sensitivity = [
            compare(cell_rows[a_key], cell_rows[b_key], args.a_day, args.b_day, threshold, cancel)
            for threshold in (15, 30, 60)
            for cancel in (False, True)
        ]
        active_outcome = "delay_or_cancel" if args.include_cancellations else "delay"
        active = next(row for row in sensitivity
                      if row["threshold"] == args.threshold and row["outcome"] == active_outcome)
        differences = [row["difference_pp"] for row in sensitivity
                       if row["difference_pp"] is not None]
        report = {
            "carrier_counts": dict(carriers),
            "carrier": args.carrier,
            "a": a_key, "b": b_key,
            "cells": [
                {"weekday": day, "window": window, **cell_summary(
                    cell_rows[day, window], args.threshold, args.include_cancellations
                )}
                for day in DAYS for window in WINDOWS
            ],
            "comparison": active,
            "sensitivity": sensitivity,
            "sign_reversal": min(differences) < 0 < max(differences)
            if len(differences) >= 2 else None,
            "prediction_all": prediction(flights),
            "prediction_carrier": prediction(flights, args.carrier),
        }
        output = write_snapshot(args.route, flights, manifest)
        (output / "analysis.json").write_text(json.dumps(report, indent=2, allow_nan=False) + "\n",
                                              encoding="utf-8")
        print(f"Saved {len(flights):,} cleaned flights and two JSON reports in {output}")
    except (OSError, ValueError, BadZipFile, csv.Error) as error:
        parser.exit(1, f"Data preparation failed: {error}\n")


if __name__ == "__main__":
    main()