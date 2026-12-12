import csv
import json
from bisect import bisect_left, bisect_right
from collections import defaultdict
from datetime import date, timedelta
from functools import cache
from operator import itemgetter
from pathlib import Path

from flask import Flask, abort, render_template, request, send_from_directory
from plotly.offline import get_plotlyjs

DATA = Path(__file__).parent / "data"
COUNTY_FILES = [f"us-counties-{year}.csv" for year in range(2020, 2024)]
POPULATION_FILE = "co-est2021-alldata.csv"
METRICS = {"cases": 1, "deaths": 2}
REPORT_DATE = itemgetter(0)
AREA_TYPES = {
    "CA": "Census Area",
    "Cty&Bor": "City and Borough",
    "Muny": "Municipality",
    "Muno": "Municipio",
}
# Postal codes match the state shapes in Plotly's U.S. basemap.
STATE_CODES = dict(pair.split(":") for pair in """
    01:AL 02:AK 04:AZ 05:AR 06:CA 08:CO 09:CT 10:DE 11:DC 12:FL
    13:GA 15:HI 16:ID 17:IL 18:IN 19:IA 20:KS 21:KY 22:LA 23:ME
    24:MD 25:MA 26:MI 27:MN 28:MS 29:MO 30:MT 31:NE 32:NV 33:NH
    34:NJ 35:NM 36:NY 37:NC 38:ND 39:OH 40:OK 41:OR 42:PA 44:RI
    45:SC 46:SD 47:TN 48:TX 49:UT 50:VT 51:VA 53:WA 54:WV 55:WI 56:WY
""".split())
app = Flask(__name__)
app.config["TEMPLATES_AUTO_RELOAD"] = True


def county_label(properties):
    name, area_type = properties["NAME"], properties["LSAD"]
    suffix = AREA_TYPES.get(area_type, area_type)
    return f"{name} {suffix}" if suffix else name


def observation(row):
    return row["date"], int(row["cases"]), int(row["deaths"]) if row["deaths"] else None


@cache
def load_populations():
    populations = {}
    with (DATA / POPULATION_FILE).open(encoding="latin-1", newline="") as source:
        for row in csv.DictReader(source):
            if row["SUMLEV"] == "040":
                key = STATE_CODES.get(row["STATE"])
            elif row["SUMLEV"] == "050":
                key = row["STATE"] + row["COUNTY"]
            else:
                continue
            if key:
                populations[key] = int(row["POPESTIMATE2021"])
    return populations


@cache
def load_data():
    boundaries = json.loads((DATA / "geojson-counties-fips.json").read_text())
    labels = {feature["id"]: county_label(feature["properties"]) for feature in boundaries["features"]}
    populations = load_populations()
    counties = {}
    county_series = defaultdict(list)
    state_series = defaultdict(list)
    mapped_states = {}

    for filename in COUNTY_FILES:
        with (DATA / filename).open(newline="") as source:
            for row in csv.DictReader(source):
                fips = row["fips"]
                if fips not in labels:
                    continue
                county_series[fips].append(observation(row))
                if fips not in counties:
                    counties[fips] = {
                        "fips": fips, "county": labels[fips], "state": row["state"],
                        "population": populations.get(fips),
                    }

    with (DATA / "us-states.csv").open(newline="") as source:
        for row in csv.DictReader(source):
            state = row["state"]
            state_series[state].append(observation(row))
            if code := STATE_CODES.get(row["fips"]):
                mapped_states[code] = state

    first = min(rows[0][0] for rows in state_series.values())
    last = max(rows[-1][0] for rows in state_series.values())
    return counties, county_series, state_series, mapped_states, first, last


def selection():
    _, _, _, _, first, last = load_data()
    start = request.args.get("start", first)
    end = request.args.get("end", last)
    metric = request.args.get("metric", "cases")
    try:
        start = date.fromisoformat(start).isoformat()
        end = date.fromisoformat(end).isoformat()
        metric_index = METRICS[metric]
    except (ValueError, KeyError):
        abort(400, "Use valid dates and choose cases or deaths.")
    if not first <= start <= end <= last:
        abort(400, "Use an ordered date range within the archive.")
    return start, end, metric_index


def window(rows, start, end):
    return (
        bisect_left(rows, start, key=REPORT_DATE),
        bisect_right(rows, end, key=REPORT_DATE),
    )


def range_total(rows, start, end, metric):
    left, right = window(rows, start, end)
    if left == right:
        return None, None
    reported = rows[right - 1][0]
    latest = rows[right - 1][metric]
    baseline = rows[left - 1][metric] if left else 0
    if latest is None or baseline is None:
        return None, reported
    return latest - baseline, reported


def range_series(rows, start, end, metric):
    left, right = window(rows, start, end)
    return [(row[0], row[metric]) for row in rows[left:right]]


def daily_averages(rows, start, end, metric):
    # Use calendar dates so a missing report cannot lengthen the window.
    counts = {row[0]: row[metric] for row in rows}
    averages = []
    for day, total in range_series(rows, start, end, metric):
        prior_day = date.fromisoformat(day) - timedelta(days=7)
        prior = counts.get(prior_day.isoformat())
        averages.append((total - prior) / 7 if total is not None and prior is not None else None)
    return averages


@app.get("/")
def index():
    versions = {
        name: (Path(app.static_folder) / name).stat().st_mtime_ns
        for name in ("dashboard.css", "dashboard.js")
    }
    return render_template("index.html", versions=versions), {"Cache-Control": "no-cache"}


@app.get("/api/counties")
def map_data():
    counties, county_series, _, _, first, last = load_data()
    start, end, metric = selection()
    areas = []
    for fips, county in counties.items():
        value, reported = range_total(county_series[fips], start, end, metric)
        areas.append({**county, "value": value, "date": reported})
    return {"areas": areas, "first": first, "last": last}


@app.get("/api/trends/<fips>")
def trends(fips):
    counties, county_series, state_series, _, _, _ = load_data()
    county = counties.get(fips)
    if county is None:
        abort(404)
    start, end, metric = selection()
    statewide = state_series.get(county["state"], [])
    return {
        "location": county,
        "county": range_series(county_series[fips], start, end, metric),
        "state": range_series(statewide, start, end, metric),
        "county_average": daily_averages(county_series[fips], start, end, metric),
        "state_average": daily_averages(statewide, start, end, metric),
    }


@app.get("/api/states")
def state_map_data():
    _, _, state_series, mapped_states, first, last = load_data()
    start, end, metric = selection()
    areas = []
    populations = load_populations()
    for code, state in mapped_states.items():
        value, reported = range_total(state_series[state], start, end, metric)
        areas.append({
            "fips": code, "state": state, "value": value, "date": reported,
            "population": populations.get(code),
        })
    return {"areas": areas, "first": first, "last": last}


@app.get("/api/states/<code>/trend")
def state_trend(code):
    _, _, state_series, mapped_states, _, _ = load_data()
    state = mapped_states.get(code)
    if state is None:
        abort(404)
    start, end, metric = selection()
    return {
        "location": {"state": state},
        "state": range_series(state_series[state], start, end, metric),
        "state_average": daily_averages(state_series[state], start, end, metric),
    }


@app.get("/plotly.js")
@cache
def plotly_js():
    return app.response_class(get_plotlyjs(), mimetype="application/javascript")


@app.get("/map-data/<name>")
def map_asset(name):
    if name not in {"geojson-counties-fips.json", "usa_110m.json", "world_110m.json"}:
        abort(404)
    return send_from_directory(DATA, name)
