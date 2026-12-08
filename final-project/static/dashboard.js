"use strict";

const byId = id => document.getElementById(id);
const origin = byId("origin");
const destination = byId("destination");
const carrier = byId("carrier");
const cutoff = byId("threshold");
const outcome = byId("outcome");
const message = byId("status");
const pipeline = byId("pipeline");
const viewButtons = [...document.querySelectorAll("[data-view]")];
const comparisonCards = document.querySelector(".cards");
const differencePanel = document.querySelector(".difference");
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });
const points = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "exceptZero"
});
const outcomeLabels = { delay: "Delay only", disruption: "Delay or cancellation" };
const colors = ["deepskyblue", "hotpink"];
const pageSize = 12;

let currentRequest;
let metadataRoute;
let allDaysOnly = false;
let selectedContext;
let view = "compare";
let offset = 0;

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function showTable(target, headings, rows) {
  const table = element("table");
  const header = table.createTHead().insertRow();
  for (const heading of headings) {
    const cell = element("th", heading);
    cell.scope = "col";
    header.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const value of row) {
      const cell = tr.insertCell();
      if (value instanceof Node) cell.append(value);
      else cell.textContent = value;
    }
  }
  target.replaceChildren(table);
  return table;
}

function formatRate(rate) {
  return rate === null ? "Unavailable" : percent.format(rate);
}

function formatPoints(value) {
  return value === null ? "Unavailable" : points.format(value);
}

function formatInterval(bounds) {
  return bounds ? bounds.map(formatPoints).join(" to ") : "Unavailable";
}

function routeCode() {
  return `${origin.value}-${destination.value}`;
}

function updateAirportSelection() {
  const available = origin.selectedOptions[0].dataset.destinations.split(" ");
  for (const option of destination.options) option.disabled = !available.includes(option.value);
  if (!available.includes(destination.value)) {
    const previousOrigin = metadataRoute?.split("-")[0];
    destination.value = available.includes(previousOrigin) ? previousOrigin : available[0];
  }
  byId("route-heading").textContent =
    `Traveling between ${origin.selectedOptions[0].dataset.city} and ${destination.selectedOptions[0].dataset.city}`;
}

async function api(path, params, signal) {
  const query = new URLSearchParams({ route: routeCode(), ...params });
  const response = await fetch(`/api/v1/${path}?${query}`, { signal });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error?.message || "Unable to load the data.");
  return payload;
}

function setCell(side, day, window) {
  byId(`${side}-day`).value = day;
  byId(`${side}-window`).value = window;
}

function readCells() {
  return {
    a_day: byId("a-day").value, a_window: byId("a-window").value,
    b_day: byId("b-day").value, b_window: byId("b-window").value
  };
}

function resetCells(cells) {
  const available = cells.filter(cell => cell.available);
  const defaults = cells.filter(cell => cell.weekday === "Mon" &&
    ["06-12", "18-24"].includes(cell.departure_window));
  const selected = defaults.length === 2 && defaults.every(cell => cell.available)
    ? defaults : available.slice(0, 2);
  ["a", "b"].forEach((side, index) => {
    const cell = selected[index];
    setCell(side, cell?.weekday ?? "", cell?.departure_window ?? "");
  });
  byId("heatmap-target").value = "a";
}

function showHeatmap(cells, pair, noAvailableWindows) {
  byId("heatmap-target").disabled = noAvailableWindows;
  const rows = [];
  for (let index = 0; index < cells.length; index += 4) {
    const day = cells.slice(index, index + 4);
    rows.push([day[0].weekday, ...day.map(cell => {
      const selected = ["a", "b"].find(side =>
        pair[`${side}_day`] === cell.weekday && pair[`${side}_window`] === cell.departure_window);
      const button = element("button", `${selected ? selected.toUpperCase() + " · " : ""}${formatRate(cell.rate)}`);
      button.type = "button";
      button.className = "heat-cell";
      button.disabled = noAvailableWindows || cell.eligible_n === 0;
      if (selected) button.dataset.selected = selected;
      button.setAttribute("aria-label",
        `${cell.day_name} ${cell.window}, ${formatRate(cell.rate)}, ${cell.event_n} of ${cell.eligible_n} eligible${selected ? ", departure " + selected.toUpperCase() : ""}`);
      button.append(element("small", `${cell.event_n}/${cell.eligible_n}`));
      if (cell.rate !== null) {
        button.style.backgroundColor = `color-mix(in srgb, var(--heat-high) ${cell.rate * 100}%, var(--heat-low))`;
      }
      button.addEventListener("click", () => {
        const target = byId("heatmap-target");
        const side = target.value;
        setCell(side, cell.weekday, cell.departure_window);
        target.value = side === "a" ? "b" : "a";
        target.focus();
        changeSelection();
      });
      return button;
    })]);
  }
  const table = showTable(byId("heatmap-table"), ["Day", ...cells.slice(0, 4).map(cell => cell.window)], rows);
  table.className = "heatmap";
}

function showComparison(result) {
  for (const side of ["a", "b"]) {
    const cell = result[side];
    const card = byId(`result-${side}`);
    const rate = card.querySelector(".rate");
    const bar = card.querySelector("progress");
    card.querySelector("h2").textContent = `${side.toUpperCase()} · ${cell.day_name}`;
    card.querySelector(".window").textContent = `${cell.window} local departure time`;
    rate.textContent = formatRate(cell.rate);
    rate.toggleAttribute("data-missing", cell.rate === null);
    bar.hidden = cell.rate === null;
    bar.value = cell.rate ?? 0;
    card.querySelector(".counts").textContent =
      `${cell.event_n} of ${cell.eligible_n} eligible flights · ${outcomeLabels[result.outcome]}`;
    card.querySelector(".scheduled").textContent =
      `${cell.scheduled_n} scheduled · ${cell.canceled_n} canceled · ${cell.diverted_n} diverted · ${cell.missing_delay_n} missing delay`;
  }
  byId("gap").textContent = result.difference_pp === null
    ? "Comparison unavailable" : `${formatPoints(result.difference_pp)} percentage points`;
  const context = byId("comparison-context");
  const delta = result.difference_pp;
  context.hidden = delta === null;
  if (delta === 0) {
    context.textContent = "The two selected departure windows had the same rate in this sample.";
  } else if (delta !== null) {
    const lower = delta < 0 ? result.b : result.a;
    const higher = delta < 0 ? result.a : result.b;
    const label = cell => `${cell.day_name} ${cell.window}`;
    const gap = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 2 }).format(Math.abs(delta));
    const events = result.outcome === "disruption" ? "delays or cancellations" : "delays";
    const uncertain = result.ci95_pp && result.ci95_pp[0] <= 0 && result.ci95_pp[1] >= 0;
    context.textContent = `In this sample, ${label(lower)} had about ${gap} fewer ${events} per 100 eligible flights than ${label(higher)}.`
      + (uncertain ? " The interval includes zero, so it’s unclear which window is more reliable." : "");
  }
  byId("interval").textContent = result.ci95_pp
    ? `Approximate 95% interval: ${formatInterval(result.ci95_pp)} percentage points`
    : (result.difference_pp === null
      ? "Both windows need at least 20 eligible flights."
      : "There were too few eligible service dates or valid draws for an interval.");
  comparisonCards.hidden = differencePanel.hidden = false;
}

function graphic(tag, attributes, text) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function plot(target, { title, labels, series, ticks, formatY, domain, areaLabels }) {
  const left = 56, top = 14, width = 490, height = 170;
  const svg = graphic("svg", {
    class: "plot", viewBox: areaLabels ? "0 0 660 220" : "0 0 570 220",
    role: "img", "aria-label": title
  });
  const y = value => top + height * (domain[1] - value) / (domain[1] - domain[0]);
  const x = index => left + 32 + index * (width - 64) / Math.max(1, labels.length - 1);
  for (const tick of ticks) {
    svg.append(graphic("line", { x1: left, x2: left + width, y1: y(tick), y2: y(tick),
      stroke: tick === 0 ? "#8297b3" : "#d0dced" }));
    svg.append(graphic("text", { x: left - 8, y: y(tick) + 4, "text-anchor": "end" }, formatY(tick)));
  }
  if (areaLabels) {
    areaLabels.forEach(([value, label, emphasized]) => {
      svg.append(graphic("text", {
        x: left + width + 10, y: y(value) + 4,
        class: emphasized ? "area-label is-emphasized" : "area-label"
      }, label));
    });
  }
  labels.forEach((label, index) => {
    svg.append(graphic("text", { x: x(index), y: 205, "text-anchor": "middle" }, label));
  });
  const key = element("div");
  key.className = "plot-key context";
  series.forEach(({ label, values, intervals, color: seriesColor }, index) => {
    const color = seriesColor ?? colors[index];
    const legend = element("span", label);
    legend.style.setProperty("--series", color);
    key.append(legend);
    values.forEach((value, position) => {
      if (value === null) return;
      const px = x(position) + (index - (series.length - 1) / 2) * 9;
      const bounds = intervals?.[position];
      if (bounds) {
        svg.append(graphic("line", { x1: px, x2: px, y1: y(bounds[0]), y2: y(bounds[1]),
          stroke: color, "stroke-width": 2 }));
      }
      svg.append(graphic("circle", { cx: px, cy: y(value), r: 4, fill: color }));
    });
  });
  target.prepend(svg, key);
}

function openComparison(event) {
  event.preventDefault();
  const compareTab = viewButtons.find(button => button.dataset.view === "compare");
  compareTab.click();
  compareTab.focus();
}

function showPrediction(result) {
  const target = byId("prediction-results");
  const score = value => value === null ? "Unavailable" : value.toFixed(5);
  const delta = result.brier_delta;
  let takeaway = "We had too few August flights to tell whether departure time helps predict delays.";
  if (delta !== null) {
    if (delta <= 0) {
      const resultText = delta === 0
        ? "Knowing the departure time didn’t improve the August predictions."
        : Math.abs(delta) < .001
          ? "Knowing the departure time made the August predictions only slightly more accurate."
          : "Knowing the departure time helped predict August delays.";
      takeaway = resultText + (Math.abs(delta) < .001
        ? " If both flights fit your plans, this gives you little reason to rearrange them around departure time alone."
        : "");
    } else {
      takeaway = "Adding the departure time made the August predictions less accurate. For these flights, knowing the time didn’t help us predict a delay.";
    }
  }
  const summary = element("p", takeaway);
  summary.className = "context";
  const details = element("details");
  details.append(
    element("summary", "How I checked the estimates"),
    element("p", `I used June and July flights to estimate delays of 15 minutes or more, then checked those estimates on ${result.test_n} completed August flights with a recorded arrival delay. The Brier score measures how far the estimates were from what happened. Lower is better. Airline only: ${score(result.baseline_brier)}. Airline and time: ${score(result.expanded_brier)}.`)
  );
  const fallbacks = result.fallback_counts;
  const airlineRate = fallbacks.expanded_to_baseline ?? 0;
  const overallRate = fallbacks.baseline_to_overall ?? 0;
  if (airlineRate || overallRate) {
    details.append(element("p",
      `When there were too few earlier flights for a window, I used the airline’s overall estimate for ${airlineRate} flights in the time-of-day model. The airline-only model used the rate across all airlines for ${overallRate} flights when airline data was sparse.`));
  }
  const rows = ["00-06", "06-12", "12-18", "18-24"].map(window => [window, result.by_window[window]]);
  showTable(target, ["Window", "Test flights", "Observed", "Carrier only", "Carrier + window"],
    rows.map(([window, row]) => [window, row.test_n, formatRate(row.observed_rate),
      formatRate(row.baseline_mean), formatRate(row.expanded_mean)]));
  plot(target, {
    title: "Observed and predicted August delay rates by time window",
    labels: rows.map(([window]) => window),
    series: [
      ["Observed", "observed_rate", "#142743"],
      ["Carrier only", "baseline_mean", "deepskyblue"],
      ["Carrier + window", "expanded_mean", "hotpink"]
    ].map(([label, key, color]) => ({
      label, color, values: rows.map(([, row]) => row[key])
    })),
    ticks: [0, .25, .5, .75, 1], formatY: value => percent.format(value), domain: [0, 1]
  });
  const graphGuide = element("p");
  graphGuide.className = "context";
  const compareLink = element("a", allDaysOnly ? "Delays by time of day" : "Compare departures");
  compareLink.href = "#view-compare";
  compareLink.addEventListener("click", openComparison);
  graphGuide.append("Use ", compareLink, allDaysOnly
    ? " to see how often flights were late in each time window across all days and airlines."
    : " to see which of two specific time slots had fewer delays in the past.",
    " This chart checks whether time of day helped predict delays a month later. The closer an estimate is to the navy dot, the closer it came to what happened in August.");
  target.prepend(summary, graphGuide);
  target.append(details);
}

function showSensitivity(result) {
  const target = byId("sensitivity-results");
  const table = showTable(target,
    ["Cutoff", "Outcome", "A eligible", "B eligible", "B − A (pp)", "95% interval (pp)", "Lower rate"],
    result.scenarios.map(row => [
      `${row.threshold}+ min`, outcomeLabels[row.outcome], row.eligible_a, row.eligible_b,
      formatPoints(row.difference_pp), formatInterval(row.ci95_pp),
      row.lower_event_window ?? (row.difference_pp === 0 ? "Tie" : "Unavailable")
    ]));
  const selectedIndex = result.scenarios.findIndex(row =>
    String(row.threshold) === cutoff.value && row.outcome === outcome.value);
  if (selectedIndex !== -1) {
    table.tBodies[0].rows[selectedIndex].className = "active-scenario";
  }
  const lowerWindow = result.scenarios[selectedIndex]?.lower_event_window;
  const extent = Math.max(5, ...result.scenarios.flatMap(row =>
    (row.ci95_pp ?? [row.difference_pp ?? 0]).map(Math.abs)));
  const bound = Math.ceil(extent / 5) * 5;
  plot(target, {
    title: "Departure B minus A. Above zero A looks better, below zero B looks better."
      + (lowerWindow ? ` Departure ${lowerWindow} has the lower rate for the selected settings.` : ""),
    labels: ["15 min", "30 min", "60 min"],
    series: Object.entries(outcomeLabels).map(([code, label]) => {
      const rows = result.scenarios.filter(row => row.outcome === code);
      return { label, values: rows.map(row => row.difference_pp), intervals: rows.map(row => row.ci95_pp) };
    }),
    ticks: [-bound, 0, bound], domain: [-bound, bound], formatY: value => `${value} pp`,
    areaLabels: [
      [bound / 2, "A looks better", lowerWindow === "A"],
      [-bound / 2, "B looks better", lowerWindow === "B"]
    ]
  });
}

function showPilotSummary(windows) {
  const panel = byId("pilot-summary");
  panel.hidden = !windows;
  if (!windows) return;
  const includeCancellations = outcome.value === "disruption";
  const eventLabel = includeCancellations ? "arrived late or were canceled" : "arrived late";
  const labels = {
    "00:00–06:00": "Midnight to 6 a.m.",
    "06:00–12:00": "6 a.m. to noon",
    "12:00–18:00": "Noon to 6 p.m.",
    "18:00–24:00": "6 p.m. to midnight"
  };
  byId("pilot-outcome").textContent = includeCancellations
    ? `Counts flights that arrived at least ${cutoff.value} minutes late or were canceled.`
    : `Counts flights that arrived at least ${cutoff.value} minutes late.`;

  const ranked = windows.filter(window => window.rate !== null).sort((a, b) => a.rate - b.rate);
  const takeaway = byId("pilot-takeaway");
  takeaway.hidden = ranked.length < 2 || ranked[0].rate === ranked[1].rate;
  if (!takeaway.hidden) {
    const best = ranked[0];
    takeaway.textContent = `Flights scheduled from ${labels[best.window].toLowerCase()} had the lowest rate in this sample. ${formatRate(best.rate)} ${eventLabel}.`;
  }

  byId("pilot-results").replaceChildren(...windows.map(window => {
    const row = element("li");
    const title = element("div");
    title.className = "pilot-row-title";
    title.append(element("strong", labels[window.window]));
    row.append(title);
    if (window.rate !== null) {
      title.append(element("strong", formatRate(window.rate)));
      const bar = element("progress");
      bar.max = 1;
      bar.value = window.rate;
      bar.setAttribute("aria-hidden", "true");
      row.append(bar, element("p", `${window.event_n} of ${window.eligible_n} flights ${eventLabel}.`));
    } else {
      const note = window.scheduled_n === 0
        ? "No flights were scheduled in this time window."
        : "Too few flights to show a rate.";
      row.append(element("p", note));
    }
    return row;
  }));
}

function showProvenance(payload) {
  const data = payload.result;
  const sourceLink = byId("data-source");
  sourceLink.href = data.source_url;
  sourceLink.textContent = data.source_title + (data.local_pilot ? " (local pilot)" : "");
  const target = byId("provenance");
  const stages = [
    ["Acquisition", `${data.source_title} · June through August 2025 · ${payload.dataset_version}`],
    ["Cleaning", `${data.included.toLocaleString()} route records retained`],
    ["Analysis", `Each group needs ${data.minimum_flights} eligible flights. Delay-only rates use completed flights with a known delay. The cancellation option adds cancellations to the event and eligible counts.`]
  ];
  target.replaceChildren(...stages.flatMap(([title, text]) => [element("h2", title), element("p", text)]));
  const funnel = element("ul");
  for (const [reason, count] of Object.entries(data.row_counts.exclusions)) {
    funnel.append(element("li", `${count.toLocaleString()} excluded · ${reason.replaceAll("_", " ")}`));
  }
  target.children[3].after(funnel);
}

async function loadRows(signal, pair) {
  const side = byId("data-side").value;
  if (!pair[`${side}_day`] || !pair[`${side}_window`]) return;
  const { result } = await api("data", {
    carrier: carrier.value, weekday: pair[`${side}_day`],
    window: pair[`${side}_window`], limit: pageSize, offset
  }, signal);
  if (signal.aborted) return;
  showTable(byId("data-results"), ["Date", "Flight", "Scheduled local", "Status", "Arrival delay", "Record ID"],
    result.rows.map(row => {
      const time = row.scheduled_departure_minute;
      const local = `${String(Math.floor(time / 60)).padStart(2, "0")}:${String(time % 60).padStart(2, "0")}`;
      const id = element("code", row.record_id.slice(0, 10));
      id.title = row.record_id;
      return [row.service_date, `${row.carrier} ${row.flight_number}`, local, row.status,
        row.arrival_delay_min === null ? "Unavailable" : `${row.arrival_delay_min} min`, id];
    }));
  byId("data-context").textContent = result.total
    ? `Departure ${side.toUpperCase()} · ${offset + 1}–${offset + result.rows.length} of ${result.total} flights`
    : "There are no scheduled flights in this window.";
  byId("previous").disabled = offset === 0;
  byId("next").disabled = offset + pageSize >= result.total;
}

function updateViews() {
  if (allDaysOnly && view === "sensitivity") view = "compare";
  for (const button of viewButtons) {
    const name = button.dataset.view;
    const active = view === name;
    button.hidden = allDaysOnly && name === "sensitivity";
    button.setAttribute("aria-pressed", active);
    byId(`view-${name}`).hidden = !active;
    if (name === "compare") {
      const label = allDaysOnly ? "Delays by time of day" : "Compare departures";
      button.textContent = label;
      byId("view-compare").setAttribute("aria-label", label);
    }
  }
  document.querySelector(".views").classList.toggle("two-views", allDaysOnly);
  byId("comparison-controls").hidden = view === "prediction";
  byId("carrier-control").hidden = allDaysOnly && view !== "prediction";
  byId("departure-selections").hidden = allDaysOnly;
  byId("weekday-heatmap").hidden = allDaysOnly;
  byId("flight-drilldown").hidden = allDaysOnly;
}

async function refresh() {
  currentRequest?.abort();
  const controller = new AbortController();
  currentRequest = controller;
  const { signal } = controller;
  message.hidden = false;
  message.textContent = "Loading results…";
  comparisonCards.hidden = differencePanel.hidden = true;
  byId("pilot-summary").hidden = true;
  if (pipeline.open) {
    byId("data-results").replaceChildren();
    byId("data-context").textContent = "Select a day and time to see the flights.";
    byId("previous").disabled = byId("next").disabled = true;
  }
  try {
    if (metadataRoute !== routeCode()) {
      const key = routeCode();
      const payload = await api("metadata", {}, signal);
      if (signal.aborted) return;
      carrier.replaceChildren(...payload.result.carriers.map(item =>
        new Option(`${item.name} (${item.carrier})`, item.carrier)));
      carrier.value = payload.result.default_carrier;
      showProvenance(payload);
      metadataRoute = key;
      allDaysOnly = Boolean(payload.result.local_pilot);
      updateViews();
    }
    const base = { carrier: carrier.value, threshold: cutoff.value, outcome: outcome.value };
    if (allDaysOnly && view === "compare") {
      const { result } = await api("analysis/heatmap", base, signal);
      if (signal.aborted) return;
      showPilotSummary(result.all_days);
      message.hidden = true;
      return;
    }
    const context = `${routeCode()}/${carrier.value}`;
    let heatmap;
    if (!allDaysOnly && (view !== "prediction" || selectedContext !== context)) {
      const result = (await api("analysis/heatmap", base, signal)).result;
      if (signal.aborted) return;
      heatmap = result.cells;
      if (selectedContext !== context) {
        resetCells(heatmap);
        selectedContext = context;
      }
    }
    const noAvailableWindows = heatmap?.every(cell => !cell.available);
    if (noAvailableWindows) resetCells(heatmap);
    const pair = readCells();
    const incomplete = Object.values(pair).some(value => !value);
    const identical = pair.a_day === pair.b_day && pair.a_window === pair.b_window;
    if (view === "compare") showHeatmap(heatmap, pair, noAvailableWindows);
    if (view !== "prediction" && (incomplete || identical)) {
      if (view === "sensitivity") byId("sensitivity-results").replaceChildren();
      message.textContent = noAvailableWindows
        ? "No time slots have enough eligible flights to compare for this selection."
        : incomplete
          ? "Choose a day and time for both departures."
          : "Choose a different day or time for A and B.";
      if (pipeline.open) await loadRows(signal, pair);
      return;
    }
    if (view === "compare") {
      const { result } = await api("analysis/compare", { ...base, ...pair }, signal);
      if (signal.aborted) return;
      showComparison(result);
    } else if (view === "prediction") {
      const params = byId("prediction-group").value === "all" ? {} : { carrier: carrier.value };
      const { result } = await api("analysis/prediction", params, signal);
      if (signal.aborted) return;
      showPrediction(result);
    } else {
      const { result } = await api("analysis/sensitivity", { carrier: carrier.value, ...pair }, signal);
      if (signal.aborted) return;
      showSensitivity(result);
    }
    if (pipeline.open && !allDaysOnly) await loadRows(signal, pair);
    if (!signal.aborted) message.hidden = true;
  } catch (error) {
    if (!signal.aborted) message.textContent = error.message || "Could not load dashboard results.";
  }
}

function changeSelection() {
  offset = 0;
  refresh();
}

for (const airport of [origin, destination]) {
  airport.addEventListener("change", () => {
    updateAirportSelection();
    changeSelection();
  });
}
for (const id of ["carrier", "threshold", "outcome", "a-day", "a-window", "b-day", "b-window",
  "prediction-group", "data-side"]) {
  byId(id).addEventListener("change", changeSelection);
}
for (const button of viewButtons) {
  button.addEventListener("click", () => {
    view = button.dataset.view;
    updateViews();
    changeSelection();
  });
}
byId("reliability-compare-link").addEventListener("click", openComparison);
pipeline.addEventListener("toggle", () => {
  if (pipeline.open) changeSelection();
});
byId("previous").addEventListener("click", () => {
  offset = Math.max(0, offset - pageSize);
  refresh();
});
byId("next").addEventListener("click", () => {
  offset += pageSize;
  refresh();
});
refresh();
