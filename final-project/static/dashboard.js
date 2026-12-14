"use strict";

const byId = id => document.getElementById(id);
const origin = byId("origin");
const destination = byId("destination");
const carrier = byId("carrier");
const predictionGroup = byId("prediction-group");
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
const rateLabels = { delay: "delay rate", disruption: "rate of delays or cancellations" };
const colors = ["deepskyblue", "hotpink"];
const pageSize = 12;
const dayparts = {
  "00-06": ["Overnight", "12–6 am"],
  "06-12": ["Morning", "6 am–noon"],
  "12-18": ["Afternoon", "noon–6 pm"],
  "18-24": ["Evening", "6 pm–12 am"]
};
const manual = element("details");
manual.id = "manual-selections";
const selections = byId("departure-selections");
selections.before(manual);
manual.append(element("summary", "Choose by day and time"), selections);
let compareManualOpen = false;

const heatNote = element("p");
heatNote.id = "heatmap-note";
heatNote.className = "context heat-note";
byId("heatmap-table").after(heatNote);

// Keep the two selected flights in view while the traveler explores the week.
const gridPanel = byId("weekday-heatmap");
const nextSide = byId("heatmap-target");
const pairBar = element("div");
pairBar.className = "pair-bar";
pairBar.setAttribute("role", "group");
pairBar.setAttribute("aria-label", "Choose which departure to change");
gridPanel.querySelector(".context").after(pairBar);
nextSide.closest("label").hidden = true;
const resultLink = element("a", "View results ↓");
resultLink.className = "result-link";
resultLink.href = "#departure-results";
resultLink.hidden = true;
comparisonCards.id = "departure-results";
comparisonCards.tabIndex = -1;
gridPanel.querySelector(".panel-heading").append(resultLink);

const pairButtons = ["a", "b"].map(side => {
  const button = element("button");
  button.type = "button";
  button.value = side;
  const letter = element("span", side.toUpperCase());
  letter.className = "pair-letter";
  const text = element("span");
  text.className = "pair-text";
  text.append(element("small", "Departure " + side.toUpperCase()), element("strong", "Choose a time"));
  button.append(letter, text, element("b", "—"));
  button.addEventListener("click", () => {
    nextSide.value = side;
    showNextSide();
  });
  pairBar.append(button);
  return button;
});
function showNextSide() {
  for (const button of pairButtons) {
    button.setAttribute("aria-pressed", String(nextSide.value === button.value && !button.disabled));
  }
}

const swap = element("button");
swap.type = "button";
swap.id = "swap";
swap.className = "route-swap";
swap.append(icon("M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"));
destination.closest("label").before(swap);

const viewPaths = {
  compare: "M3 6h7v5H3zM14 6h7v5h-7zM3 15h7m4 0h7",
  prediction: "M3 4v16h18M5 15l5-6 4 3 6-8",
  sensitivity: "M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4"
};
for (const button of viewButtons) {
  const label = element("span", button.textContent.trim());
  label.className = "view-label";
  const symbol = icon(viewPaths[button.dataset.view]);
  symbol.classList.add("view-icon");
  button.replaceChildren(symbol, label);
  button.setAttribute("aria-controls", `view-${button.dataset.view}`);
}

let currentRequest;
let metadataRoute;
let minimumFlights = 20;
let allDaysOnly = false;
let selectedContext;
let view = "compare";
let offset = 0;

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(path) {
  const svg = graphic("svg", { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none",
    stroke: "currentColor", "stroke-width": 1.7, "stroke-linecap": "round",
    "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" });
  svg.append(graphic("path", { d: path }));
  return svg;
}

function showTable(target, headings, rows) {
  const table = element("table");
  const header = table.createTHead().insertRow();
  for (const heading of headings) {
    const cell = element("th");
    cell.append(heading);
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
  const reverseOrigin = [...origin.options].find(option => option.value === destination.value);
  swap.hidden = !reverseOrigin?.dataset.destinations.split(" ").includes(origin.value);
  swap.title = `Swap airports to see ${destination.value} to ${origin.value}`;
  swap.setAttribute("aria-label", swap.title);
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

function resetCells(cells, keepPair = false) {
  const available = cells.filter(cell => cell.available);
  if (keepPair) {
    const pair = readCells();
    const selected = available.filter(cell => ["a", "b"].some(side =>
      cell.weekday === pair[`${side}_day`] && cell.departure_window === pair[`${side}_window`]));
    if (selected.length === 2) return;
  }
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
  const container = byId("heatmap-table");
  const target = byId("heatmap-target");
  target.disabled = noAvailableWindows;
  for (const button of pairButtons) {
    const side = button.value;
    const cell = cells.find(c => c.weekday === pair[`${side}_day`] &&
      c.departure_window === pair[`${side}_window`]);
    const name = cell ? `${cell.day_name} ${dayparts[cell.departure_window][0].toLowerCase()}` : "Choose a time";
    button.querySelector("strong").textContent = name;
    button.querySelector("b").textContent = cell?.available ? formatRate(cell.rate) : "—";
    button.disabled = noAvailableWindows;
    button.setAttribute("aria-label", `Change departure ${side.toUpperCase()}, ${name}`);
  }
  showNextSide();
  gridPanel.querySelector("h2").textContent = outcome.value === "delay"
    ? "When were flights delayed?" : "When were flights delayed or canceled?";
  gridPanel.querySelector(".context").textContent = noAvailableWindows
    ? `Times are local to ${origin.selectedOptions[0].dataset.city}.`
    : `Pick two time slots to compare. Times are local to ${origin.selectedOptions[0].dataset.city}.`;
  const focused = container.contains(document.activeElement) ? document.activeElement.dataset.slot : null;
  const eventText = `arrived at least ${cutoff.value} minutes late`
    + (outcome.value === "disruption" ? " or were canceled" : "");
  const rows = [];
  for (let index = 0; index < cells.length; index += 4) {
    const day = cells.slice(index, index + 4);
    rows.push([day[0].weekday, ...day.map(cell => {
      const selected = cell.available ? ["a", "b"].filter(side =>
        pair[`${side}_day`] === cell.weekday && pair[`${side}_window`] === cell.departure_window) : [];
      const noFlights = cell.scheduled_n === 0;
      const rateText = cell.available ? formatRate(cell.rate) : noFlights ? "—" : "Too few";
      const button = element("button");
      button.type = "button";
      button.className = "heat-cell";
      button.dataset.slot = `${cell.weekday}-${cell.departure_window}`;
      button.disabled = !cell.available;
      button.setAttribute("aria-pressed", String(selected.length > 0));
      if (!cell.available) button.dataset.missing = noFlights ? "no-flights" : "too-few";
      if (selected.length) {
        button.dataset.selected = selected.join(" ");
        const badge = element("span", selected.join("/").toUpperCase());
        badge.className = "heat-badge";
        button.append(badge, " ");
      }
      const value = element("span", rateText);
      value.className = "heat-value";
      button.append(value);
      const counts = `${cell.event_n} of ${cell.eligible_n} flights ${eventText}.`;
      const description = noFlights ? "No scheduled flights." : cell.available
        ? `${rateText}. ${counts}` : `Too few flights to show a rate. ${counts}`;
      const picked = selected.length ? ` Selected for Departure ${selected.map(side => side.toUpperCase()).join(" and ")}.` : "";
      button.setAttribute("aria-label", `${cell.day_name}, ${cell.window}. ${description}${picked}`);
      button.title = description;
      if (!noFlights) {
        const count = element("small", `${cell.event_n}/${cell.eligible_n}`);
        count.className = "heat-count";
        button.append(count);
      }
      if (cell.available) {
        button.style.backgroundColor = `color-mix(in srgb, var(--heat-high) ${cell.rate * 100}%, var(--heat-low))`;
      }
      button.addEventListener("click", () => {
        button.focus({ preventScroll: true });
        const side = target.value;
        setCell(side, cell.weekday, cell.departure_window);
        target.value = side === "a" ? "b" : "a";
        showNextSide();
        changeSelection();
      });
      return button;
    })]);
  }
  const headers = cells.slice(0, 4).map(cell => {
    const [name, hours] = dayparts[cell.departure_window];
    const group = document.createDocumentFragment();
    const title = element("span", name);
    title.className = "daypart";
    const time = element("small", hours);
    time.className = "daypart-hours";
    group.append(title, " ", time);
    return group;
  });
  const table = showTable(container, ["Day", ...headers], rows);
  table.className = "heatmap";
  table.setAttribute("aria-label", "Flight delays by weekday and local departure time");
  table.setAttribute("aria-describedby", heatNote.id);
  for (const row of table.tBodies[0].rows) {
    const header = element("th", row.cells[0].textContent);
    header.scope = "row";
    row.cells[0].replaceWith(header);
  }
  const sample = cells.find(cell => cell.available && cell.event_n > 0) ?? cells.find(cell => cell.available);
  const example = sample
    ? `For example, ${sample.event_n}/${sample.eligible_n} means ${sample.event_n} of ${sample.eligible_n} flights ${eventText}.`
    : `The counts show how many flights ${eventText} out of those with a known outcome.`;
  heatNote.textContent = `${example} A dash means no flights were scheduled. “Too few” means fewer than ${minimumFlights} flights could be counted.`;
  if (focused) table.querySelector(`[data-slot="${focused}"]:not([disabled])`)?.focus({ preventScroll: true });
}

function showComparison(result) {
  const rateLabel = rateLabels[result.outcome];
  for (const side of ["a", "b"]) {
    const cell = result[side];
    const card = byId(`result-${side}`);
    const rate = card.querySelector(".rate");
    const bar = card.querySelector("progress");
    card.querySelector("h2").textContent = `Departure ${side.toUpperCase()} · ${cell.day_name} ${dayparts[cell.departure_window][0].toLowerCase()}`;
    card.querySelector(".window").textContent = `${cell.window} local departure time`;
    rate.textContent = formatRate(cell.rate);
    rate.toggleAttribute("data-missing", cell.rate === null);
    bar.setAttribute("aria-label", `Departure ${side.toUpperCase()} ${rateLabel}`);
    bar.hidden = cell.rate === null;
    bar.value = cell.rate ?? 0;
    card.querySelector(".counts").textContent =
      `${cell.event_n} of ${cell.eligible_n} flights arrived at least ${cutoff.value} minutes late`
      + (result.outcome === "disruption" ? " or were canceled." : ".");
    card.querySelector(".scheduled").textContent =
      `${cell.scheduled_n} scheduled · ${cell.canceled_n} canceled · ${cell.diverted_n} diverted · ${cell.missing_delay_n} missing delay`;
  }
  const delta = result.difference_pp;
  byId("gap").textContent = delta === null ? "Too few flights to compare"
    : delta === 0 ? `Both departures had the same ${rateLabel}.`
    : `Departure ${delta < 0 ? "B" : "A"} had the lower ${rateLabel}.`;
  const context = byId("comparison-context");
  if (delta === null) {
    context.textContent = `Both windows need at least ${minimumFlights} eligible flights.`;
  } else if (delta === 0) {
    context.textContent = `Both windows had a ${rateLabel} of ${formatRate(result.a.rate)} in this sample.`;
  } else {
    const lower = delta < 0 ? result.b : result.a;
    const higher = delta < 0 ? result.a : result.b;
    const label = cell => `${cell.day_name} ${cell.window}`;
    const gap = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 2 }).format(Math.abs(delta));
    const events = result.outcome === "disruption" ? "delays or cancellations" : "delays";
    const uncertain = result.ci95_pp && result.ci95_pp[0] <= 0 && result.ci95_pp[1] >= 0;
    context.textContent = `In this sample, ${label(lower)} had about ${gap} fewer ${events} per 100 eligible flights than ${label(higher)}.`
      + (uncertain ? " With this many flights, either departure could still be the more reliable choice." : "");
  }
  if (delta !== null && !result.ci95_pp) {
    context.textContent += " There were too few eligible service dates or valid draws for an interval.";
  }
  resultLink.hidden = comparisonCards.hidden = differencePanel.hidden = false;
}

function graphic(tag, attributes, text) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

// Draw against the width available to the graph so phone labels keep their reading size.
const chartObservers = new WeakMap();
function plot(target, { title, labels, series, ticks, formatY, domain, areaLabels }) {
  chartObservers.get(target)?.disconnect();
  const svg = graphic("svg", { class: "plot", role: "img", "aria-label": title });
  const key = element("div");
  key.className = "plot-key context";
  series.forEach(({ label, color }, index) => {
    const legend = element("span", label);
    legend.style.setProperty("--series", color ?? colors[index]);
    key.append(legend);
  });
  target.prepend(svg, key);
  let drawnWidth = 0;
  function draw() {
    const total = Math.floor(svg.getBoundingClientRect().width);
    if (total < 1 || total === drawnWidth) return;
    drawnWidth = total;
    const left = total < 420 ? 45 : 56;
    const right = total - (areaLabels ? 99 : 13);
    const width = right - left, top = 18, height = 160;
    const y = value => top + height * (domain[1] - value) / (domain[1] - domain[0]);
    const x = index => left + (index + .5) * width / labels.length;
    svg.setAttribute("viewBox", `0 0 ${total} 212`);
    svg.replaceChildren();
    for (const tick of ticks) {
      svg.append(graphic("line", { x1: left, x2: right, y1: y(tick), y2: y(tick),
        stroke: tick === 0 ? "#8297b3" : "#d0dced" }));
      svg.append(graphic("text", { x: left - 6, y: y(tick) + 4, "text-anchor": "end" }, formatY(tick)));
    }
    for (const [value, label, emphasized] of areaLabels ?? []) {
      svg.append(graphic("text", { x: right + 7, y: y(value) + 4,
        class: emphasized ? "area-label is-emphasized" : "area-label" }, label));
    }
    labels.forEach((label, index) => {
      svg.append(graphic("text", { x: x(index), y: 199, "text-anchor": "middle" }, label));
    });
    series.forEach(({ values, intervals, color: seriesColor }, index) => {
      const color = seriesColor ?? colors[index];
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
  }
  draw();
  const observer = new ResizeObserver(draw);
  observer.observe(svg);
  chartObservers.set(target, observer);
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
  const route = `from ${origin.selectedOptions[0].text} to ${destination.selectedOptions[0].text}`;
  const airlineScope = predictionGroup.value === "all"
    ? "across all airlines" : `on ${carrier.selectedOptions[0].text}`;
  const count = result.test_n.toLocaleString();
  const sample = `We checked ${count} August ${result.test_n === 1 ? "flight" : "flights"} ${route} ${airlineScope}.`;
  const delta = result.brier_delta;
  let takeaway = "That’s too few flights to tell whether departure time helps predict delays.";
  if (delta !== null) {
    if (delta <= 0) {
      const resultText = delta === 0
        ? "The predictions were just as accurate using the airline alone as they were using the airline and departure time."
        : Math.abs(delta) < .001
          ? "Knowing the departure time made the August predictions only slightly more accurate."
          : "Knowing the departure time helped predict August delays.";
      takeaway = resultText + (Math.abs(delta) < .001
        ? " If both flights fit your plans, this gives you little reason to rearrange them around departure time alone."
        : "");
    } else {
      takeaway = "Adding departure time made our predictions less accurate for arrival delays of 15 minutes or more.";
    }
  }
  const summary = element("p", `${sample} ${takeaway}`);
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
      `When there were too few earlier flights for a window, I used the airline’s overall estimate for ${airlineRate} flights in the time-of-day model. The airline-only model used the delay rate across all airlines for ${overallRate} flights when airline data was sparse.`));
  }
  const rows = ["00-06", "06-12", "12-18", "18-24"].map(window => [window, result.by_window[window]]);
  showTable(target, ["Window", "Test flights", "Observed", "Carrier only", "Carrier + window"],
    rows.map(([window, row]) => [window, row.test_n, formatRate(row.observed_rate),
      formatRate(row.baseline_mean), formatRate(row.expanded_mean)]));
  const predictionTable = target.querySelector("table");
  const scroll = element("div");
  scroll.className = "table-scroll";
  predictionTable.replaceWith(scroll);
  scroll.append(predictionTable);
  plot(target, {
    title: "Observed and predicted August delay rates by time window",
    labels: rows.map(([window]) => dayparts[window][0]),
    series: [
      ["What happened", "observed_rate", "#142743"],
      ["Airline only", "baseline_mean", "deepskyblue"],
      ["Airline and time", "expanded_mean", "hotpink"]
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
    ["Cutoff", "Outcome", "A eligible", "B eligible", "B − A (pp)", "95% interval (pp)", "Lower delay or cancellation rate"],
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
  const scroll = element("div");
  scroll.className = "table-scroll";
  table.replaceWith(scroll);
  scroll.append(table);
  const lowerWindow = result.scenarios[selectedIndex]?.lower_event_window;
  const extent = Math.max(5, ...result.scenarios.flatMap(row =>
    (row.ci95_pp ?? [row.difference_pp ?? 0]).map(Math.abs)));
  const bound = Math.ceil(extent / 5) * 5;
  plot(target, {
    title: "Departure B minus A. Above zero A looks better, below zero B looks better."
      + (lowerWindow ? ` Departure ${lowerWindow} had the lower ${rateLabels[outcome.value]} for the selected settings.` : ""),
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
    takeaway.textContent = `Flights scheduled from ${labels[best.window].toLowerCase()} had the lowest ${rateLabels[outcome.value]} in this sample. ${formatRate(best.rate)} ${eventLabel}.`;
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
      button.querySelector(".view-label").textContent = label;
      byId("view-compare").setAttribute("aria-label", label);
    }
  }
  document.querySelector(".views").classList.toggle("two-views", allDaysOnly);
  byId("comparison-controls").hidden = view === "prediction";
  byId("carrier-control").hidden = allDaysOnly && view !== "prediction";
  manual.hidden = allDaysOnly || view === "prediction";
  if (!manual.hidden) {
    if (view === "compare") {
      if (!byId("weekday-heatmap").contains(manual)) {
        byId("weekday-heatmap").append(manual);
        manual.open = compareManualOpen;
      }
    } else if (!byId("comparison-controls").contains(manual)) {
      compareManualOpen = manual.open;
      byId("comparison-controls").append(manual);
      manual.open = true;
    }
  }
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
  resultLink.hidden = comparisonCards.hidden = differencePanel.hidden = true;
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
      const selectedCarrier = carrier.value === "all" ? "all" : payload.result.default_carrier;
      carrier.replaceChildren(new Option("All airlines", "all"), ...payload.result.carriers.map(item =>
        new Option(`${item.name} (${item.carrier})`, item.carrier)));
      carrier.value = selectedCarrier;
      minimumFlights = payload.result.minimum_flights;
      showProvenance(payload);
      metadataRoute = key;
      allDaysOnly = Boolean(payload.result.local_pilot);
      updateViews();
    }
    const allAirlines = carrier.value === "all";
    if (allAirlines) predictionGroup.value = "all";
    predictionGroup.querySelector('option[value="selected"]').disabled = allAirlines;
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
        const [previousRoute, previousCarrier] = (selectedContext ?? "").split("/");
        resetCells(heatmap, previousRoute === routeCode() && (allAirlines || previousCarrier === "all"));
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
      const params = predictionGroup.value === "all" ? {} : { carrier: carrier.value };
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

swap.addEventListener("click", () => {
  if (swap.hidden) return;
  const previousOrigin = origin.value;
  origin.value = destination.value;
  destination.value = previousOrigin;
  updateAirportSelection();
  changeSelection();
});
updateAirportSelection();
updateViews();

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
