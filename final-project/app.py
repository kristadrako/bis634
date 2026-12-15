"""Flask dashboard for nonstop routes between selected airports."""

from collections import Counter, defaultdict
import csv
import hashlib
import json

from flask import Flask, jsonify, render_template, request

from flight_analysis import (
    AIRPORTS as DOMESTIC_AIRPORTS,
    DAYS, DEFAULT_ROUTE, MIN_FLIGHTS, ROOT, ROUTE_SNAPSHOTS, WINDOWS,
    cell_summary, compare, prediction, sha256_file,
)

from prepare_cirium import ROUTE as HANEDA_ROUTE, SNAPSHOT as HANEDA_SNAPSHOT

AIRPORTS = dict(DOMESTIC_AIRPORTS)
snapshots = dict(ROUTE_SNAPSHOTS)
if (HANEDA_SNAPSHOT / "manifest.json").is_file():
    AIRPORTS["HND"] = "Tokyo Haneda"
    snapshots[HANEDA_ROUTE] = HANEDA_SNAPSHOT

app = Flask(__name__)
day_names = dict(zip(DAYS, (
    "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
)))
window_labels = {key: f"{key[:2]}:00–{key[3:]}:00" for key in WINDOWS}
route_labels = {route: route.replace("-", " → ") for route in snapshots}
carrier_labels = {
    "AA": "American Airlines", "AS": "Alaska Airlines", "B6": "JetBlue",
    "DL": "Delta Air Lines", "F9": "Frontier Airlines", "G4": "Allegiant Air",
    "MQ": "Envoy Air", "NK": "Spirit Airlines", "OH": "PSA Airlines",
    "OO": "SkyWest Airlines", "UA": "United Airlines", "WN": "Southwest Airlines",
    "YX": "Republic Airways", "NH": "All Nippon Airways", "JL": "Japan Airlines",
}
cutoffs = {"under15": "under15", "all": "all", "15": 15, "30": 30, "60": 60}
selection_parameters = {"a_day", "b_day", "a_window", "b_window"}
manifests, flights, carriers = {}, {}, {}
cells = defaultdict(list)

for route, snapshot in snapshots.items():
    manifest_path = snapshot / "manifest.json"
    path = snapshot / "flights.csv"
    if route != DEFAULT_ROUTE and not manifest_path.exists() and not path.exists():
        continue
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != manifest["processed_sha256"]:
        raise ValueError(f"Snapshot checksum mismatch: {path}")
    with path.open(encoding="utf-8", newline="") as stream:
        rows = list(csv.DictReader(stream))
    if not rows or len(rows) != manifest["included"]:
        raise ValueError(f"Unexpected snapshot size: {path}")
    for row in rows:
        if f"{row['origin']}-{row['destination']}" != route:
            raise ValueError(f"Unexpected route in {path}")
        row["scheduled_departure_minute"] = int(row["scheduled_departure_minute"])
        delay = row["arrival_delay_min"]
        row["arrival_delay_min"] = float(delay) if delay else None
        cells[route, row["carrier"], row["weekday"], row["departure_window"]].append(row)
    manifests[route] = manifest
    flights[route] = rows
    carriers[route] = Counter(row["carrier"] for row in rows)


destinations_by_origin = {
    origin: [destination for destination in AIRPORTS if f"{origin}-{destination}" in flights]
    for origin in AIRPORTS
}


class APIError(Exception):
    def __init__(self, message, status=400, code="invalid_parameter"):
        super().__init__(message)
        self.status = status
        self.code = code


@app.errorhandler(APIError)
def api_error(error):
    return jsonify(error={"code": error.code, "message": str(error)}), error.status


@app.errorhandler(500)
def unexpected_error(_error):
    return jsonify(error={"code": "internal_error", "message": "The request could not be completed."}), 500


def get_route(*allowed):
    parameters = {"route", *allowed}
    if set(request.args) - parameters or any(
        len(request.args.getlist(name)) > 1 for name in parameters
    ):
        raise APIError("Use supported parameters at most once.")
    route = request.args.get("route", DEFAULT_ROUTE)
    if route not in flights:
        raise APIError("Choose two different airports with flights in this dataset.")
    return route


def default_carrier(route):
    return min(carriers[route], key=lambda code: (-carriers[route][code], code))


def get_carrier(route, default=None):
    carrier = request.args.get("carrier", default)
    if carrier == "all":
        return None
    if carrier is not None and carrier not in carriers[route]:
        raise APIError("Choose a reporting airline available on this route.", 404, "unknown_carrier")
    return carrier


def get_outcome():
    threshold = request.args.get("threshold", "15")
    outcome = request.args.get("outcome", "delay")
    if threshold not in cutoffs:
        raise APIError("Choose a supported delay cutoff.")
    if outcome not in {"delay", "disruption"}:
        raise APIError("Choose delay or disruption.")
    return cutoffs[threshold], outcome


def check_cell(day, window):
    if day is not None and day not in day_names:
        raise APIError("Choose a weekday code from Mon through Sun.")
    if window is not None and window not in WINDOWS:
        raise APIError("Choose one of the four departure windows.")


def get_selection():
    if "day" in request.args and selection_parameters.intersection(request.args):
        raise APIError("Use day or the A/B selection parameters.")
    day = request.args.get("day", "Mon")
    a = (request.args.get("a_day", day), request.args.get("a_window", "06-12"))
    b = (request.args.get("b_day", day), request.args.get("b_window", "18-24"))
    check_cell(*a)
    check_cell(*b)
    if a == b:
        raise APIError("Choose a different day or time for A and B.")
    return a, b


def annotate_cell(summary, day, window):
    return dict(summary, weekday=day, day=day, day_name=day_names[day],
                departure_window=window, window=window_labels[window],
                available=summary["rate"] is not None)


def flights_in_cell(route, carrier, day, window):
    if carrier is not None:
        return cells.get((route, carrier, day, window), [])
    return [row for code in carriers[route]
            for row in cells.get((route, code, day, window), [])]


def get_comparison(route, carrier, a, b, threshold, outcome):
    result = compare(flights_in_cell(route, carrier, *a),
                     flights_in_cell(route, carrier, *b),
                     a[0], b[0], threshold, outcome == "disruption")
    result.update(a=annotate_cell(result["a"], *a), b=annotate_cell(result["b"], *b),
                  outcome=outcome, route=route, carrier=carrier or "all", route_label=route_labels[route],
                  status="ok" if result["difference_pp"] is not None else "insufficient_data")
    return result


def response(route, result):
    return jsonify(dataset_version=manifests[route]["dataset_version"], result=result)


@app.get("/")
def index():
    origin, destination = DEFAULT_ROUTE.split("-")
    airports = dict(sorted(AIRPORTS.items(), key=lambda item: item[1].casefold()))
    script_version = sha256_file(ROOT / "static" / "dashboard.js")[:12]
    return render_template("index.html", day_names=day_names, window_labels=window_labels,
                           script_version=script_version,
                           airports=airports, destinations_by_origin=destinations_by_origin,
                           default_origin=origin, default_destination=destination)


@app.get("/healthz")
def health():
    return jsonify(status="ok")


@app.get("/api/v1/metadata")
def metadata():
    route = get_route()
    manifest = manifests[route]
    return response(route, {
        **manifest,
        "origin": manifest["scope"]["origin"], "destination": manifest["scope"]["destination"],
        "date_start": flights[route][0]["service_date"], "date_end": flights[route][-1]["service_date"],
        "row_counts": {"included": manifest["included"], "exclusions": manifest["exclusions"]},
        "windows": list(WINDOWS), "minimum_flights": MIN_FLIGHTS,
        "default_carrier": default_carrier(route),
        "carriers": [
            {"carrier": code, "name": carrier_labels.get(code, code), "scheduled_n": count}
            for code, count in sorted(
                carriers[route].items(), key=lambda item: carrier_labels.get(item[0], item[0]).casefold()
            )
        ],
    })


@app.get("/api/v1/data")
def data():
    route = get_route("carrier", "weekday", "window", "limit", "offset")
    carrier = get_carrier(route)
    day, window = request.args.get("weekday"), request.args.get("window")
    check_cell(day, window)
    try:
        limit = int(request.args.get("limit", 50))
        offset = int(request.args.get("offset", 0))
    except ValueError:
        raise APIError("Use integer pagination values.") from None
    if not 1 <= limit <= 200 or offset < 0:
        raise APIError("Use a limit from 1 through 200 and a nonnegative offset.")
    rows = [
        row for row in flights[route]
        if (carrier is None or row["carrier"] == carrier)
        and (day is None or row["weekday"] == day)
        and (window is None or row["departure_window"] == window)
    ]
    return response(route, {"rows": rows[offset:offset + limit], "total": len(rows),
                            "limit": limit, "offset": offset})


@app.get("/api/v1/analysis/heatmap")
def heatmap():
    route = get_route("carrier", "threshold", "outcome")
    carrier = get_carrier(route, default_carrier(route))
    threshold, outcome = get_outcome()
    include_cancellations = outcome == "disruption"
    result = {"cells": [
        annotate_cell(cell_summary(flights_in_cell(route, carrier, day, window),
                                   threshold, include_cancellations), day, window)
        for day in DAYS for window in WINDOWS
    ]}
    if manifests[route].get("local_pilot"):
        result["all_days"] = [
            {"window": window_labels[window], **cell_summary(
                [row for row in flights[route] if row["departure_window"] == window],
                threshold, include_cancellations,
            )}
            for window in WINDOWS
        ]
    return response(route, result)


@app.get("/api/v1/analysis/compare")
def compare_departures():
    route = get_route("carrier", "threshold", "outcome", "day", *selection_parameters)
    carrier = get_carrier(route, default_carrier(route))
    threshold, outcome = get_outcome()
    a, b = get_selection()
    result = get_comparison(route, carrier, a, b, threshold, outcome)
    if not selection_parameters.intersection(request.args):
        result.update(day=a[0], day_name=day_names[a[0]])
    return response(route, result)


@app.get("/api/v1/analysis/prediction")
def predict():
    route = get_route("carrier")
    result = prediction(flights[route], get_carrier(route))
    result["status"] = "ok" if result["baseline_brier"] is not None else "insufficient_data"
    return response(route, result)


@app.get("/api/v1/analysis/sensitivity")
def sensitivity():
    route = get_route("carrier", "day", *selection_parameters)
    carrier = get_carrier(route, default_carrier(route))
    a, b = get_selection()
    scenarios = []
    for cutoff in (15, 30, 60):
        for outcome in ("delay", "disruption"):
            result = get_comparison(route, carrier, a, b, cutoff, outcome)
            delta = result["difference_pp"]
            lower = None if delta is None or delta == 0 else ("A" if delta > 0 else "B")
            scenarios.append({
                "threshold": cutoff, "outcome": outcome,
                "eligible_a": result["a"]["eligible_n"], "eligible_b": result["b"]["eligible_n"],
                "difference_pp": delta, "ci95_pp": result["ci95_pp"],
                "lower_event_window": lower, "status": result["status"],
            })
    differences = [row["difference_pp"] for row in scenarios if row["difference_pp"] is not None]
    reversal = min(differences) < 0 < max(differences) if len(differences) >= 2 else None
    return response(route, {"scenarios": scenarios, "sign_reversal": reversal})
