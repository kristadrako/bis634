const map = document.querySelector("#county-map");
const trend = document.querySelector("#trend-chart");
const averageChart = document.querySelector("#average-chart");
const rankingChart = document.querySelector("#ranking-chart");
const search = document.querySelector("#county-select");
const list = document.querySelector("#places");
const status = document.querySelector("#status");
const dashboard = document.querySelector(".dashboard");
const filters = document.querySelector("#filters");
const datePicker = document.querySelector("#date-picker");
const rangeButton = document.querySelector("#active-range");
const startInput = document.querySelector("#start");
const endInput = document.querySelector("#end");
const reset = document.querySelector("#reset");
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const numbers = new Intl.NumberFormat("en-US");
const config = { responsive: true, displayModeBar: false, displaylogo: false };
const font = { family: "-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif", color: "#465d76", size: 12 };
const localColor = "#1565c0";
const stateColor = "#800000";
const phone = matchMedia("(max-width: 600px)");
const nationalView = document.querySelector("#national-view");
let focusedState;
let boundaries;
let archive;
let currentRequest;
let currentData;
let selection;
let lastCounty;
let matches = [];
let cursor = -1;
let busy = true;

async function getJson(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

function locationName(area) {
  return !area.county || area.county === area.state ? area.state : `${area.county}, ${area.state}`;
}

function setBusy(value) {
  busy = value;
  dashboard.setAttribute("aria-busy", String(value));
  for (const control of [search, reset, rangeButton, ...filters.querySelectorAll("fieldset")]) {
    control.disabled = value;
  }
}

function metricTrace(rows, name, color, axis, dash, metric) {
  return {
    type: "scatter", mode: rows.length === 1 ? "markers" : "lines", name, yaxis: axis,
    x: rows.map(([date]) => date), y: rows.map(([, count]) => count),
    line: { color, dash, width: 2.7 },
    hovertemplate: `%{y:,} ${metric}<extra>%{fullData.name}</extra>`,
  };
}

function renderLegend(container, traces, showTotals) {
  container.replaceChildren(...traces.map(trace => {
    const item = document.createElement("div");
    item.style.setProperty("--series", trace.line.color);
    const label = document.createElement("span");
    label.className = trace.line.dash === "dash" ? "dashed" : "";
    label.textContent = trace.name;
    item.append(label);
    if (showTotals) {
      const total = document.createElement("strong");
      const value = trace.y.at(-1);
      total.textContent = value == null ? "No data" : numbers.format(value);
      item.append(total);
    }
    return item;
  }));
}

function trendLayout(traces, metric, daily) {
  const comparing = traces.length === 2;
  const margin = phone.matches ? 49 : 62;
  const layout = {
    font, autosize: true,
    margin: { l: margin, r: comparing ? margin : 20, t: 16, b: 54 },
    hovermode: "x unified", showlegend: false,
    xaxis: { title: { text: "Report date", standoff: 10 }, type: "date",
      nticks: phone.matches ? 4 : 6, showgrid: false, automargin: true },
  };
  for (const trace of traces) {
    const right = trace.yaxis === "y2";
    const scope = right || !comparing ? "State" : "Local";
    layout[right ? "yaxis2" : "yaxis"] = {
      title: { text: `${scope} ${metric}${daily ? " per day" : ""}`, font: { color: trace.line.color, size: 12 }, standoff: 5 },
      tickfont: { color: trace.line.color, size: 11 }, tickformat: "~s", automargin: true,
      rangemode: "tozero", gridcolor: "#e4ebf2", zerolinecolor: "#cbd8e6",
      ...(right ? { overlaying: "y", side: "right", showgrid: false } : {}),
    };
  }
  if (!traces.some(trace => trace.y.some(value => value !== null))) {
    layout.annotations = [{
      text: daily ? "Insufficient data for a full week" : "No reports for these dates",
      xref: "paper", yref: "paper", x: 0.5, y: 0.5, showarrow: false, bgcolor: "#fff",
    }];
  }
  return layout;
}

async function showTrends(area) {
  currentRequest?.abort();
  const request = new AbortController();
  currentRequest = request;
  const { metric, mode, query } = currentData;
  const stateMode = mode === "state";
  const url = stateMode ? `/api/states/${area.fips}/trend` : `/api/trends/${area.fips}`;
  selection = area;
  if (!stateMode) lastCounty = area;
  search.value = locationName(area);
  status.textContent = "Loading trends…";
  try {
    const data = await getJson(`${url}?${query}`, request.signal);
    if (request.signal.aborted) return;
    const traces = stateMode
      ? [metricTrace(data.state, area.state, stateColor, "y", "solid", metric)]
      : [
        metricTrace(data.county, area.county, localColor, "y", "solid", metric),
        metricTrace(data.state, area.state, stateColor, "y2", "dash", metric),
      ];
    const averages = stateMode ? [data.state_average] : [data.county_average, data.state_average];
    const averageTraces = traces.map((trace, index) => {
      const values = averages[index];
      return {
        ...trace, y: values,
        mode: values.filter(value => value !== null).length === 1 ? "markers" : "lines",
        hovertemplate: `%{y:,.1f} ${metric}/day<extra>%{fullData.name}</extra>`,
      };
    });
    document.querySelector("#trend-title").textContent = `Cumulative ${metric}`;
    document.querySelector("#trend-description").textContent =
      `Last reported totals through ${dateFormat.format(new Date(currentData.end))}`;
    document.querySelector("#average-title").textContent = `7-day average of new ${metric}`;
    renderLegend(document.querySelector("#totals"), traces, true);
    renderLegend(document.querySelector("#average-legend"), traces, false);
    await Promise.all([
      Plotly.react(trend, traces, trendLayout(traces, metric, false), config),
      Plotly.react(averageChart, averageTraces, trendLayout(averageTraces, metric, true), config),
    ]);
    if (request.signal.aborted) return;
    if (!traces[0].y.some(value => value !== null)) {
      document.querySelector("#trend-description").textContent =
        `No reports for ${locationName(area)} in this period.`;
    }
    status.textContent = "";
  } catch (error) {
    if (request.signal.aborted) return;
    Plotly.purge(trend);
    Plotly.purge(averageChart);
    document.querySelector("#totals").replaceChildren();
    document.querySelector("#average-legend").replaceChildren();
    status.textContent = "Could not load trends. Select a location to try again.";
    console.error(error);
  }
}

function renderRanking(areas, metric) {
  const top = areas.filter(area => area.value > 0 && area.population > 0)
    .map(area => ({ ...area, rate: area.value * 100000 / area.population }))
    .sort((a, b) => b.rate - a.rate || a.fips.localeCompare(b.fips))
    .slice(0, 10);
  const compact = phone.matches;
  document.querySelector("#ranking-title").textContent =
    `Top 10 counties by ${metric === "cases" ? "case" : "death"} rate`;
  document.querySelector("#ranking-description").textContent =
    `Net increase in ${metric} per 100,000 residents nationwide`;
  const labels = top.map(locationName);
  const ticktext = labels.map(label => compact ? label.replace(", ", "<br>") : label);
  return Plotly.react(rankingChart, [{
    type: "bar", orientation: "h", x: top.map(area => area.rate), y: labels,
    customdata: top.map(area => [area.value, area.population]),
    marker: { color: localColor },
    texttemplate: "%{x:,.1f}", textposition: "outside", cliponaxis: false,
    textfont: { size: compact ? 10 : 12 },
    hovertemplate: `%{y}<br>%{x:,.1f} ${metric} per 100,000<br>%{customdata[0]:,} ${metric}<br>Population %{customdata[1]:,}<extra></extra>`,
  }], {
    font, autosize: true, margin: { l: 4, r: compact ? 57 : 74, t: 6, b: 54 },
    bargap: compact ? .48 : .34,
    yaxis: { automargin: true, autorange: "reversed", tickfont: { size: compact ? 10 : 11 },
      tickvals: labels, ticktext, ticksuffix: "  ", visible: !!top.length },
    xaxis: { title: { text: `${metric === "cases" ? "Cases" : "Deaths"} per 100,000`, standoff: 10 },
      gridcolor: "#e4ebf2", zerolinecolor: "#cbd8e6", nticks: compact ? 3 : 5,
      tickformat: "~s", rangemode: "tozero", visible: !!top.length },
    annotations: top.length ? [] : [{
      text: "No reported increases", showarrow: false,
      xref: "paper", yref: "paper", x: 0.5, y: 0.5,
    }],
  }, config);
}

function mapLines(locations, selected) {
  return {
    color: locations.map(id => id === selected ? "#081a32" : "#859eb4"),
    width: locations.map(id => id === selected ? 2.3 : .3),
  };
}

function renderMap(areas, metric, mode, selected) {
  const stateMode = mode === "state";
  const focused = !stateMode && focusedState;
  const stateBoundaries = focused ? {
    type: "FeatureCollection",
    features: boundaries.features.filter(feature => feature.properties.STATE === focused.fips),
  } : boundaries;
  const visibleAreas = areas.filter(area => area.value !== null && (!focused || area.state === focused.name));
  const values = visibleAreas.map(area => area.value);
  const locations = visibleAreas.map(area => area.fips);
  const scope = stateMode ? "state" : "county";
  const metricName = metric === "cases" ? "Cases" : "Deaths";
  document.querySelector("#map-title").textContent = focused
    ? `${metricName} in ${focused.name}` : `${metricName} by ${scope}`;
  nationalView.hidden = !focused;
  document.querySelector("#map-hint").hidden = Boolean(focused);
  document.querySelector("#map-hint").textContent = stateMode
    ? "Select a state to view its trends." : "Select a county to zoom in and compare trends.";
  search.placeholder = `Find a ${scope}`;
  search.setAttribute("aria-label", search.placeholder);
  map.setAttribute("aria-label", `Reported ${metric} by ${scope}, net count`);
  let geography = { scope: "usa", showland: true, landcolor: "#e4e9ee", lakecolor: "#fff", subunitcolor: "#9db1c5" };
  if (focused) {
    geography = { visible: false, fitbounds: "geojson", projection: { type: "mercator" } };
    // The Aleutians cross the date line. Center this view on Alaska's hemisphere.
    if (focused.fips === "02") {
      geography = { visible: false, projection: {
        type: "orthographic", rotation: { lon: -154, lat: 62 }, scale: 4.2,
      } };
    }
  }
  const traces = [{
    type: "choropleth",
    ...(stateMode ? { locationmode: "USA-states" } : { geojson: stateBoundaries }),
    locations, z: values,
    customdata: visibleAreas.map(area => [locationName(area), area.date]),
    colorscale: [
      [0, "#e4f1fa"], [0.003, "#bdd9ee"], [0.015, "#82b5dc"],
      [0.06, "#438dc2"], [0.2, "#1d6097"], [1, "#08306b"],
    ],
    zmin: Math.min(0, ...values), zmax: Math.max(1, ...values),
    marker: { line: mapLines(locations, selected) },
    colorbar: { orientation: "h", x: .5, xanchor: "center", y: 0, yanchor: "bottom",
      tickformat: "~s", thickness: 9, len: .83, outlinewidth: 0, tickfont: { size: 11 }, nticks: 5 },
    hovertemplate: `<b>%{customdata[0]}</b><br>%{z:,} ${metric} (net)<br>Last report %{customdata[1]}<extra></extra>`,
  }];
  if (focused) {
    const colored = new Set(locations);
    const missing = stateBoundaries.features.filter(feature => !colored.has(feature.id));
    if (missing.length) traces.push({
      type: "choropleth", geojson: stateBoundaries,
      locations: missing.map(feature => feature.id), z: missing.map(() => 0),
      colorscale: [[0, "#e4e9ee"], [1, "#e4e9ee"]], showscale: false,
      marker: { line: { color: "#9db1c5", width: 0.4 } },
      text: missing.map(feature => feature.properties.NAME),
      hovertemplate: "%{text}<br>No reports for these dates<extra></extra>",
    });
  }
  return Plotly.react(map, traces, {
    font, autosize: true,
    margin: { l: 0, r: 0, t: 0, b: 0 },
    geo: { ...geography, domain: { y: [phone.matches ? .19 : .14, 1] } },
    annotations: visibleAreas.length ? [] : [{
      text: "No mapped reports for these dates", showarrow: false, x: .5, y: .5,
      xref: "paper", yref: "paper", bgcolor: "#fff",
    }],
  }, { ...config, topojsonURL: "/map-data/" });
}

function closeSearch() {
  list.hidden = true;
  search.setAttribute("aria-expanded", "false");
  search.removeAttribute("aria-activedescendant");
  if (selection) search.value = locationName(selection);
}

function chooseLocation(area) {
  if (busy || !area) return;
  closeSearch();
  search.blur();
  if (area.county && focusedState?.name !== area.state) {
    focusedState = { name: area.state, fips: area.fips.slice(0, 2) };
    renderMap(currentData.areas, currentData.metric, currentData.mode, area.fips);
  } else {
    const lines = mapLines(map.data[0].locations, area.fips);
    Plotly.restyle(map, { "marker.line": [lines] }, [0]);
  }
  showTrends(area);
}

nationalView.addEventListener("click", () => {
  if (busy) return;
  focusedState = null;
  renderMap(currentData.areas, currentData.metric, currentData.mode, selection.fips);
});

function searchLocations() {
  const term = search.value.trim().toLowerCase();
  matches = currentData.areas.filter(area => locationName(area).toLowerCase().includes(term));
  cursor = -1;
  search.removeAttribute("aria-activedescendant");
  list.replaceChildren(...matches.map((area, index) => {
    const option = document.createElement("div");
    option.id = `place-${index}`;
    option.setAttribute("role", "option");
    option.textContent = locationName(area);
    option.addEventListener("click", () => chooseLocation(area));
    return option;
  }));
  if (!matches.length) list.textContent = "No matching locations";
  list.scrollTop = 0;
  list.hidden = false;
  search.setAttribute("aria-expanded", "true");
}

search.addEventListener("focus", () => {
  search.value = "";
  searchLocations();
});
search.addEventListener("input", searchLocations);
search.addEventListener("blur", closeSearch);
list.addEventListener("mousedown", event => event.preventDefault());
search.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    event.preventDefault();
    search.blur();
  } else if (event.key === "Enter") {
    event.preventDefault();
    chooseLocation(matches[Math.max(0, cursor)]);
  } else if (["ArrowDown", "ArrowUp"].includes(event.key) && matches.length) {
    event.preventDefault();
    list.children[cursor]?.setAttribute("aria-selected", "false");
    const step = event.key === "ArrowDown" ? 1 : -1;
    cursor = Math.max(0, Math.min(cursor + step, matches.length - 1));
    const active = list.children[cursor];
    active.setAttribute("aria-selected", "true");
    search.setAttribute("aria-activedescendant", active.id);
    active.scrollIntoView({ block: "nearest" });
  }
});

function setControls({ metric, mode, start, end }) {
  filters.querySelector(`[name="metric"][value="${metric}"]`).checked = true;
  filters.querySelector(`[name="geography"][value="${mode}"]`).checked = true;
  document.querySelector("#period").textContent = dateFormat.formatRange(new Date(start), new Date(end));
}

function preferredArea(areas, resetSelection) {
  if (selection && !resetSelection) {
    const previous = areas.find(area => area.fips === selection.fips);
    if (previous) return previous;
    if (lastCounty?.state === selection.state && selection.county === undefined) {
      const remembered = areas.find(area => area.fips === lastCounty.fips);
      if (remembered) return remembered;
    }
    const inState = areas.filter(area => area.state === selection.state);
    if (inState.length) return inState.find(area => area.value !== null) ?? inState[0];
  }
  return areas.find(area => area.fips === "09009") ?? areas[0];
}

async function updateDashboard({ metric, mode, start, end }, resetSelection = false) {
  currentRequest?.abort();
  setBusy(true);
  status.textContent = "Updating dashboard…";
  const query = new URLSearchParams({ start, end, metric });
  try {
    const useArchive = metric === "cases" && start === archive.first && end === archive.last;
    const [counties, states] = await Promise.all([
      useArchive ? archive : getJson(`/api/counties?${query}`),
      mode === "state" ? getJson(`/api/states?${query}`) : null,
    ]);
    const areas = (states ?? counties).areas;
    areas.sort((a, b) => locationName(a).localeCompare(locationName(b)));
    const place = preferredArea(areas, resetSelection);
    if (resetSelection || mode === "state") focusedState = null;
    currentData = { metric, mode, start, end, query, areas, counties: counties.areas };
    setControls(currentData);
    await Promise.all([
      renderMap(areas, metric, mode, place.fips),
      renderRanking(counties.areas, metric),
      showTrends(place),
    ]);
  } catch (error) {
    if (currentData) setControls(currentData);
    status.textContent = "Could not update the dashboard. Please try again.";
    console.error(error);
  } finally {
    setBusy(false);
  }
}

function closeDates() {
  datePicker.hidden = true;
  rangeButton.setAttribute("aria-expanded", "false");
}

rangeButton.addEventListener("click", () => {
  if (!datePicker.hidden) return closeDates();
  startInput.value = currentData.start;
  endInput.value = currentData.end;
  endInput.setCustomValidity("");
  datePicker.hidden = false;
  rangeButton.setAttribute("aria-expanded", "true");
});
document.querySelector("#cancel").addEventListener("click", closeDates);
document.addEventListener("pointerdown", event => {
  if (!event.target.closest(".dates")) closeDates();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !datePicker.hidden) {
    closeDates();
    rangeButton.focus();
  }
});
datePicker.addEventListener("input", () => endInput.setCustomValidity(""));
datePicker.addEventListener("submit", event => {
  event.preventDefault();
  if (startInput.value > endInput.value) {
    endInput.setCustomValidity("Choose an end date on or after the start date.");
    endInput.reportValidity();
    return;
  }
  closeDates();
  updateDashboard({ ...currentData, start: startInput.value, end: endInput.value });
});
function addPreset(label, start, end) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", () => {
    closeDates();
    updateDashboard({ ...currentData, start, end });
  });
  document.querySelector("#presets").append(button);
}

filters.addEventListener("change", event => {
  if (event.target.type !== "radio") return;
  closeDates();
  updateDashboard({
    ...currentData,
    metric: filters.querySelector('[name="metric"]:checked').value,
    mode: filters.querySelector('[name="geography"]:checked').value,
  });
});
function resetDashboard() {
  closeDates();
  return updateDashboard({
    metric: "cases", mode: "area", start: archive.first, end: archive.last,
  }, true);
}
reset.addEventListener("click", resetDashboard);

phone.addEventListener("change", () => {
  if (busy || !currentData) return;
  const { areas, counties, metric, mode } = currentData;
  renderMap(areas, metric, mode, selection.fips);
  renderRanking(counties, metric);
  for (const [chart, daily] of [[trend, false], [averageChart, true]]) {
    if (chart.data) Plotly.react(chart, chart.data, trendLayout(chart.data, metric, daily), config);
  }
});

async function start() {
  try {
    [archive, boundaries] = await Promise.all([
      getJson("/api/counties"),
      getJson("/map-data/geojson-counties-fips.json"),
    ]);
    for (const input of [startInput, endInput]) {
      input.min = archive.first;
      input.max = archive.last;
    }
    addPreset("All", archive.first, archive.last);
    const firstYear = Number(archive.first.slice(0, 4));
    const lastYear = Number(archive.last.slice(0, 4));
    for (let year = firstYear; year <= lastYear; year++) {
      addPreset(year, year === firstYear ? archive.first : `${year}-01-01`,
        year === lastYear ? archive.last : `${year}-12-31`);
    }
    await resetDashboard();
    map.on("plotly_click", ({ points }) => {
      chooseLocation(currentData.areas.find(area => area.fips === points[0]?.location));
    });
  } catch (error) {
    status.textContent = "Could not load the dashboard data. Run python download_data.py and reload.";
    console.error(error);
  }
}

start();
