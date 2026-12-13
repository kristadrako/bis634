# Final Project – When should I fly to avoid delays?

[Run the dashboard in GitHub Codespaces](https://codespaces.new/kristadrako/bis634?quickstart=1&devcontainer_path=.devcontainer%2Fflight-dashboard%2Fdevcontainer.json)

In your codespace, open the **Ports** tab and select the globe icon beside **Flight Delay Dashboard** (port **8000**).

I started with a choice I might actually face when booking a flight. If I’m flying United from San Francisco to Chicago on a Monday, is it worth getting up early for a morning flight? From June through August 2025, **9 of 37 morning flights** arrived at least 15 minutes late, compared with **7 of 50 evening flights**. The evening flights had the lower delay rate that summer, but the sample leaves room for either time to be more reliable.

I built a dashboard so someone can ask the same question about their own route, airline, and days of travel. The [analysis notebook](flight_analysis.ipynb) walks through SFO to Chicago O’Hare. The dashboard extends that analysis to 82 directional routes between 11 U.S. airports.

## Try a comparison

Start with **Compare departures** and pick two cells in the heatmap. **Departure reliability** checks whether your choice holds up under different definitions of a delay. **Prediction check** asks whether knowing the time of day helped on a later month of flights. Open **How the data got here** to see the source, cleaning counts, and individual flights behind a domestic selection.

## Design document

The decision I wanted this dashboard to support was whether to book one departure over another. That determined which records I kept, what I counted as a delay, and why the dashboard shows the number of flights behind every comparison. To follow a result back to its source, start with the monthly BTS archives, then the route CSV and its manifest, then the Flask response that supplies the chart.

[Data and permissions](#where-the-data-came-from) · [Cleaning decisions](#what-i-kept-changed-and-counted) · [Results and screenshots](#three-analyses-and-what-i-learned) · [Validation and visual design](#how-i-checked-the-results-and-designed-the-display) · [API](#querying-the-api) · [Scalability](#what-would-change-with-more-data) · [Limitations](#limitations-and-failure-modes)

### Where the data came from

I downloaded three monthly ZIP archives from the Bureau of Transportation Statistics (BTS) Reporting Carrier On-Time Performance series. Each row represents a scheduled flight leg. Its scheduled local departure time tells me what a traveler could choose when booking. Its arrival delay tells me what actually happened at the other end. A route’s monthly passenger total alone couldn’t answer that question. [BTS data profile](https://www.transtats.bts.gov/DatabaseInfo.asp?QO_VQ=EFD)

I started with **1,845,381 rows** from June through August 2025 and kept **84,602 scheduled flights** with both endpoints among the eleven selected airports (AUS, BDL, BOS, DCA, EWR, IAD, JFK, LAX, LGA, ORD, and SFO). The files contained flights for 82 of the 110 possible directions. The other 1,760,779 rows served routes outside that selection. This scope lets someone compare flights between the same airports without mixing in connections or the return trip. It also gives busier airports more representation than small markets. Across those 82 routes, **81,848** flights completed the trip with a recorded arrival delay, **2,441** were canceled, and **313** were diverted. On SFO to ORD alone, the corresponding counts were 1,520, 38, and 10, out of 1,568 scheduled. [Domestic snapshots](data/processed/) · [SFO–ORD source manifest](data/processed/manifest.json)

**Permissions and provider quality.** The DOT catalog identifies the domestic data as U.S. public domain. I can share the cleaned BTS records, screenshots, and results in this portfolio. The fields describe flights and airlines and contain no passenger identities, individual travel histories, or protected health information. BTS publishes monthly files and documents units, status flags, and reporting rules. I used the 2025 reporting directive because the list of reporting carriers can change by year. A regional carrier may report a flight sold under another airline’s name. An empty route in the dashboard means there were no matching records in this snapshot. [DOT catalog record mirrored by AmeriGEOSS](https://data.amerigeoss.org/dataset/airline-on-time-performance-and-causes-of-flight-delays1) · [BTS 2025 reporting instructions](https://www.bts.gov/explore-topics-and-geography/modes/aviation/number-39-technical-directive-reporting-time) · [BTS field definitions](https://transtats.bts.gov/DL_SelectFields.aspx?QO_fu146_anzr=b0-gvzr&gnoyr_VQ=FGJ)

**Reproducing the domestic data.** Download the original [June](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2025_6.zip), [July](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2025_7.zip), and [August](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2025_8.zip) archives. Keep the filenames and place the ZIPs in `final-project/data/raw/`. From `final-project`, run `python flight_analysis.py --all-routes` to rebuild the domestic snapshots. To reproduce the notebook, use a Jupyter kernel with Matplotlib and run the cells in order with the same three ZIPs present.

**Storage and reproducibility.** Each route has a CSV with the same eleven columns and a JSON manifest. I can open the CSV to inspect one flight, while JSON preserves the nested monthly counts, exclusions, and SHA-256 checksums. A database would add a setup step for a classmate running a fixed summer of flights. The cost of CSV is that the API has to parse the types and build its own index in memory. The original retrieval date was not recorded. If BTS replaces an archive under the same name, compare its checksum with the manifest before trying to reproduce a result. The committed domestic CSVs preserve the version used here. [Cleaning code](flight_analysis.py) · [Processed snapshots](data/processed/)

**International extension.** For SFO to Tokyo Haneda, I used authenticated requests to Cirium Historical Flight Status. Each request covers one direction and one UTC date. The downloader saves each valid response locally so an interrupted run can resume within the account quota. Preparation requires every UTC day overlapping the study period, then filters by the scheduled departure date in San Francisco. Otherwise a late-evening flight could land in the wrong weekday group. It computes delay from scheduled and actual gate arrivals in UTC, which also handles trips that cross the international date line. Repeated flight IDs count once, conflicting versions halt preparation, and a completed flight with a missing gate time has an unknown delay. Having every requested file establishes date coverage, but an empty or incomplete provider response can still hide flights. [Cirium field and endpoint documentation](https://developer.cirium.com/apis/cirium-sky-api/historical-flight-status) · [Retrieval code](retrieve_cirium.py) · [Haneda preparation](prepare_cirium.py)

My credentials gave me access for the local pilot. I haven’t verified redistribution rights for its records or derived results under my account agreement, so the public data, examples, and screenshots here use BTS. A quota limit interrupted collection for other directions. For the completed Haneda direction, the local comparison view pools all weekdays and airlines into four time windows. That gives a traveler enough flights to see a pattern, at the cost of blending different airline schedules. [Cirium service terms](https://www.cirium.com/terms-and-conditions/)

### What I kept, changed, and counted

| Decision | Why I made it and what it costs |
| --- | --- |
| Keep nine source fields and derive the rest | The date, carrier, flight number, endpoints, scheduled departure, two status flags, and arrival delay are enough to identify a flight and count its outcome. Keeping this narrow snapshot makes each result traceable, but a reader would need the source files to investigate delay causes or individual aircraft. |
| Keep route direction and the reported service date | SFO to ORD and ORD to SFO have different schedules. I use the origin’s local scheduled departure time because that is the time a traveler chooses when booking. |
| Convert local HHMM to minutes, then four six-hour windows | A scheduled 09:30 departure becomes minute 570 and falls in the morning group. I treat 2400 as midnight on the reported service date. The wide windows give me more flights to compare, but they hide differences between flights near opposite ends of a window. |
| Validate dates, flight keys, times, and status flags | I exclude records I cannot assign to a flight and time reliably. I count exclusions so that a change in data quality is visible. A malformed delay can stay in the scheduled count with its delay marked missing. |
| Collapse duplicate versions and drop conflicting keys | I identify a flight by service date, reporting carrier, flight number, direction, and scheduled departure minute. Rows that agree on the retained status and delay count once. If versions disagree, I drop the group because I cannot tell which outcome to trust. This could undercount corrected flights, or count a rescheduled flight twice if its scheduled time changed. |
| Keep early arrivals and very long delays | On SFO to ORD, recorded delays ranged from 44 minutes early to 1,559 minutes late. I kept both. The threshold analysis counts a late flight once, so one unusually long delay cannot dominate the rate. |
| Keep separate counts for completed, canceled, and diverted flights | For delays only, I divide late arrivals by completed flights with a recorded delay. With cancellations included, a canceled flight adds one to both numerator and denominator. Diversions and unknown arrival delays stay out of both rates. A traveler who considers a diversion a failed trip would want a broader measure. |
| Require 20 eligible flights per group in the heatmap and departure comparisons | Changing one outcome among 20 flights moves the rate by five percentage points. I show counts below that cutoff so a reader can distinguish a thin sample from a time when no flight was scheduled. Raising the cutoff would hide more routes with infrequent service. Lowering it would let one flight carry more weight. |

In this domestic snapshot, the cleaning rules found no conflicting or duplicate records on the retained routes, and every completed flight had a recorded delay. The drop from 84,602 scheduled to 81,848 eligible for the delays-only calculation comes entirely from cancellations and diversions. An early flight stays in the denominator because it is a real example of arriving without a delay. I kept the signed delay in minutes so a reader can change the cutoff without rebuilding the data.

### Three analyses and what I learned

#### 1. Compare two departures

I compared United’s Monday morning departures (6 a.m. to noon) with Monday evening departures (6 p.m. to midnight) from SFO to ORD. At the 15-minute cutoff, **24.3%** of morning flights and **14.0%** of evening flights arrived late. That works out to about ten fewer late arrivals per 100 eligible evening flights. The approximate 95% interval for evening minus morning ran from **−27.34 to +5.19 percentage points**. On these data, I wouldn’t change a trip just to get the evening flight.

Flights on the same date can share weather and airport congestion. To estimate uncertainty, I resampled service dates 1,000 times, keeping morning and evening paired when they fell on the same weekday. For different weekdays I resampled each weekday’s dates separately. I used a fixed seed so the result is reproducible. The code requires six contributing dates per group and at least 900 valid draws to report an interval.

**Was United’s evening advantage typical?** I repeated the Monday morning versus evening comparison on every domestic route, holding the airline fixed within each route. I used the carrier with the most scheduled flights to give both windows a chance to reach 20 eligible flights. At the 15-minute cutoff, **morning had the lower delay rate on 32 routes and evening on 6**, including United from SFO to ORD. The other **44 routes** had too few eligible flights in one or both windows. Each qualifying direction gets one vote. The result describes the busier services that could support this comparison, and a lower observed rate can still have a wide interval.

![United SFO to ORD weekday heatmap with Monday morning and evening selected](screenshots/compare-departures.jpg)

*The grid shows all seven weekdays at once. The A and B labels mark the two selected departures. Counts beneath each percentage show how much evidence went into it.*

#### 2. Does the choice hold up for longer delays or cancellations?

I repeated the same comparison at 15, 30, and 60 minutes, first using delays alone and then adding cancellations. The evening departure had the lower rate in all six comparisons. The size of its advantage changed. With delays alone it was **10.32 percentage points** at 15 minutes and **4.81 points** at an hour. All six intervals crossed zero. The result was consistent across definitions, but still uncertain across dates.

Fifteen minutes follows the BTS definition of a late arrival. The longer cutoffs let someone who can tolerate a short wait ask about a more disruptive delay. Counting cancellations matters because an airline could cancel its hardest-to-operate flights and appear reliable if I looked only at the ones that arrived. All six scenarios reuse the same flights, so they tell me how sensitive the result is to my definition. They still represent one summer of evidence. [BTS on-time tables](https://www.bts.gov/topics/airline-time-tables)

![Six comparisons of United Monday departures at three delay cutoffs, with and without cancellations](screenshots/departure-reliability.jpg)

*Each dot is an evening-minus-morning difference. A line through zero means the data leave room for either departure to have the lower rate. The table gives the exact differences and intervals.*

#### 3. Does knowing the departure time help predict a later delay?

I used June and July flights to estimate the chance of arriving at least 15 minutes late. One estimate used the airline alone. The other used the airline and time window. I checked both estimates on the same **505 eligible August flights** across airlines on SFO to ORD.

I used the Brier score, the average squared distance between a predicted probability and the actual outcome (0 or 1). Lower is better. Adding the time window moved the score from **0.18164 to 0.18145**. That surprised me given the morning–evening gap above. The two results answer different questions. One compares two particular United departures over the summer. The other asks whether time of day consistently improved predictions across airlines and windows in a later month.

I used probabilities because two flights can both be more likely to arrive on time while carrying quite different risks of delay. Holding out the last month mirrors how a traveler would use earlier flights to judge a future trip. Both models learn from June and July only. An airline/window group needs 20 training flights for its own estimate. A smaller group borrows the airline estimate, or the route-wide training estimate if that airline also has fewer than 20. This keeps a rare service in the test while giving up some detail about that service.

Across all 82 domestic routes, using all airlines on each route, adding the departure window improved the August score on **43**, worsened it on **32**, and left it unchanged on **5**. Two routes had fewer than 20 eligible August flights, so they had no overall score. These are counts of routes, regardless of how many flights each carried or how much its score changed. I would check the traveler’s route before treating time of day as a reason to switch flights.

![Observed August delay rates and estimates using the airline alone or the airline and departure window](screenshots/prediction-check.jpg)

*The navy dots show what happened in August. For afternoon departures, adding the time window pushed the estimate up to 42.9%, while 31.1% actually arrived late. A small overall improvement can include windows where the estimate got worse.*

### How I checked the results and designed the display

I reconciled retained flights plus exclusions to the original record count and checked that every retained record ID was unique. The notebook uses small examples at the cutoffs to check inclusive thresholds, cancellations, and missing delays. I also changed the August outcomes and checked that the model estimates stayed the same. That catches a prediction accidentally using information from the test month. The app checks each route’s row count, direction, and file checksum when it starts. [Notebook checks](flight_analysis.ipynb) · [Flask implementation](app.py)

| Traveler’s question | Why I chose this display | What to read alongside it |
| --- | --- | --- |
| Which two departures fit my plans? | A heatmap preserves both the weekly schedule and the order of the four time windows. A ranked list would separate Monday morning from Monday evening and make the same booking decision harder to follow. | A/B badges mark the selections. Each cell gives the events and flights counted. A dash means no scheduled flights in the snapshot. “Too few” means flights were scheduled but fewer than 20 were eligible. |
| Does my choice change for an hour-long delay or a cancellation? | Six estimates share one zero line. A bar chart of A and B separately would ask the reader to subtract two bars six times and could hide how uncertain the differences are. | Below zero, B had fewer problems per 100 eligible flights. Above zero, A did. An interval reaching zero leaves room for a tie or a different ordering. The adjacent table gives the eligible counts, exact differences, and intervals. |
| Would time of day have helped me predict a delay in August? | Three dots per time window put the two estimates beside what happened. Connecting the windows with a line would imply that I estimated risk hour by hour. | The table gives each window’s August count. Even a window with just one observed flight can have a dot. The 20-flight test minimum applies to the route or airline’s overall score, so the smallest windows deserve particular caution. |

The heatmap cells are keyboard-operable buttons with visible focus, weekday and time labels, counts, and a selected state that a screen reader can announce. Numeric tables and plain-language summaries give readers another way to read the pink, blue, and navy marks. The comparison cards express the gap as fewer delays per 100 flights. A reader can expand the technical details to inspect the score or the flights behind a selection. [Dashboard controls](templates/index.html) · [Chart and table implementation](static/dashboard.js)

### Querying the API

I put the counting and prediction rules in Python so the notebook and Flask use the same functions. The browser requests only the results needed for the selected view. It uses `metadata` for the airline list and source details, `analysis/heatmap` for the selectable grid, and `analysis/compare` for the two cards and interval. Opening Departure reliability or Prediction check requests that analysis. Expanding the domestic flight details requests a 12-row page from `data`. Changing a selection cancels the previous browser request so an older response can’t overwrite a newer choice. [Flask routes](app.py) · [Browser requests](static/dashboard.js)

All six data endpoints below accept `GET`, so someone can bookmark or repeat a query without changing the snapshot. The base path is `/api/v1/`. Every successful data response has a string `dataset_version` and a `result` object. Rate fields are fractions from 0 to 1. Differences ending in `_pp` are percentage points. A missing estimate is JSON `null`, which lets the page distinguish an unavailable estimate from a genuine zero. To try the default comparison, open a terminal in the running flight dashboard codespace and enter the command below.

```sh
curl 'http://127.0.0.1:8000/api/v1/analysis/compare?route=SFO-ORD&carrier=UA&a_day=Mon&a_window=06-12&b_day=Mon&b_window=18-24&threshold=15&outcome=delay'
```

All parameters are optional. The route defaults to `SFO-ORD`. On the heatmap, comparison, and sensitivity endpoints, the carrier defaults to the most frequent reporting carrier for that route. On the data and prediction endpoints, omitting the carrier includes all carriers. Weekday codes run from `Mon` to `Sun`. Window codes are `00-06`, `06-12`, `12-18`, and `18-24`.

| GET endpoint and example query | Parameters and defaults | Fields in the returned result and an example |
| --- | --- | --- |
| `metadata?route=SFO-ORD` | `route` | Source, date range, carrier list, cleaning counts, and minimum group size. On this route, `included` is 1568, `minimum_flights` is 20, and `default_carrier` is `"UA"`. |
| `data?route=SFO-ORD&limit=1` | `route`, `carrier`, `weekday`, `window`. Omitted filters include all matching rows. Integer `limit` defaults to 50 (1–200), `offset` to 0. | `rows` is an array of cleaned records. Integer `total`, `limit`, and `offset` describe the page. This request returns one record out of 1568, United flight 1482 on June 1. |
| `analysis/heatmap?carrier=UA&threshold=15` | `route`, `carrier`, `threshold` (default 15), `outcome` (default `delay`). | `cells` contains 28 weekday/window objects with counts, a nullable numeric `rate`, and boolean `available`. Monday morning has `event_n=9` and `eligible_n=37`. The local pilot also returns an `all_days` array. |
| `analysis/compare?carrier=UA&day=Mon` | Same filters as the heatmap, plus the A/B selections below. | `a` and `b` contain the two cell summaries. `difference_pp` is about −10.32, `ci95_pp` is a two-number array (or null), and `bootstrap_valid_draws` is an integer. `status` indicates whether both rates are available. |
| `analysis/sensitivity?carrier=UA&day=Mon` | `route`, `carrier`, A/B selections. The six cutoff/outcome combinations are built in. | `scenarios` gives the threshold, outcome, eligible counts, difference, interval, lower window (A, B, or null), and status for each comparison. `sign_reversal` is a boolean or null. Here it is `false`. |
| `analysis/prediction?route=SFO-ORD` | `route` and optional `carrier` for the test group. The target is fixed at 15 minutes. | `test_n` is 505. `baseline_brier`, `expanded_brier`, and `brier_delta` are numbers or null. `by_window` gives test counts, observed rates, and both mean estimates. `fallback_counts` records how often broader estimates were used. |

For example, these fields come from the default comparison response. I’ve rounded the displayed numbers and included just the fields used in the results cards.

```json
{
  "dataset_version": "bts-sfo-ord-2025-06-08-v1-166656f2c895",
  "result": {
    "a": {"event_n": 9, "eligible_n": 37, "rate": 0.24324},
    "b": {"event_n": 7, "eligible_n": 50, "rate": 0.14},
    "difference_pp": -10.32,
    "ci95_pp": [-27.34, 5.19],
    "status": "ok"
  }
}
```

**Comparison parameters.** A defaults to Monday `06-12` and B to Monday `18-24`. Supply `a_day`, `a_window`, `b_day`, and `b_window` to override them individually, or use `day` alone to set a shared weekday. The two slots must differ. For heatmap and compare, `threshold` accepts `15`, `30`, or `60` minutes inclusive. The API also accepts `all` for any positive delay and `under15` for a positive delay under 15 minutes. Set `outcome=disruption` to include cancellations.

**Cleaned record schema.** Each row has string fields `record_id` (SHA-256 of the flight key), `service_date` (YYYY-MM-DD), `origin`, `destination`, `carrier`, `flight_number`, `weekday`, `departure_window`, and `status` (completed, canceled, or diverted). `scheduled_departure_minute` is an integer from 0 to 1439 in origin-local time. `arrival_delay_min` is a signed number or null.

**Errors and small samples.** For example, `GET /api/v1/data?limit=0` returns HTTP 400 with `{"error":{"code":"invalid_parameter","message":"Use a limit from 1 through 200 and a nonnegative offset."}}`. Unknown carriers return 404. A valid comparison with too few flights returns HTTP 200 with `status="insufficient_data"` and a null difference. `GET /healthz` returns `{"status":"ok"}` when the server is up.

### What would change with more data?

| If the dataset grows | What I would change |
| --- | --- |
| Twice as many months means roughly twice as many raw rows to scan, if traffic stays similar. The current cleaner streams the ZIPs but holds retained flight keys and versions in memory. CSV storage grows with every retained flight. | Clean one new month at a time and keep checksums per release. Write typed, compressed Parquet partitions by route and month. Including the service date in the key keeps all versions of a flight in the same month for duplicate checks. |
| At ten times the retained flights, loading and indexing all routes at Flask startup costs more time and memory per server process. A 12-row detail page still scans the route’s records before slicing the requested page. | Query only the needed partitions or use an indexed database for the detail rows. Keep pagination on the server and the heatmap at 28 cells so downloading and drawing the page stays manageable. |
| More simultaneous users can repeat the same prediction scans and six date-based bootstrap comparisons. Canceling a browser request prevents an outdated redraw, but the server may already be doing the work. | Precompute daily event and eligible counts, preserving the service date for paired resampling. Cache results by snapshot version and the full selection. Check cold-start memory, concurrent response times, and time to redraw before deciding whether extra workers would help. |
| Cirium needs one request per UTC route-day. Doubling directions or dates can exhaust quota before a route is complete. | Count missing route-days before starting, reuse valid saved responses, and publish a coverage summary only where the license permits it. A partially collected route should stay out of a full-season comparison. |

### Limitations and failure modes

| What could go wrong? | How it would affect the result and what I would check |
| --- | --- |
| Another season brings different weather, airlines, or departure schedules. | The morning–evening comparison is observational. Flights share conditions on the same date, and a storm can also span several dates. Resampling dates captures the first issue better than treating flights independently, but a short summer still limits the interval. I would compare additional seasons and repeat the holdout one month at a time. The current split and bootstrap calendar are fixed to summer 2025 and need explicit date bounds before adding another year. |
| More flights lack an arrival time or get diverted. | Excluding them can make a window look better if missing records cluster on bad travel days. I would compare scheduled, canceled, diverted, and unknown counts by carrier and window against the prior release and rerun the comparison with diversions counted as disruptions. Some diverted flights eventually reach their destination. The current definition excludes every flagged diversion consistently. |
| A provider renames a required field, changes its units, or changes which carriers report. | A missing required BTS column stops the import. A column with the same name and a new meaning could pass that check and shift every rate. I would compare the new dictionary, status totals, delay distributions, and carrier coverage against a known month before versioning the new cleaning rules. |
| A file changes after startup, or a cached response is reused too long. | Flask serves the snapshot it loaded at startup. I would publish the CSV and manifest together, restart against the new version, and invalidate any future result cache keyed to the previous release. Locally saved Cirium responses may also predate corrections from the provider. Rechecking those would require access and quota. |

For a traveler, the result is strongest when two departures both fit the itinerary, both have enough flights to compare, and the preference holds across the delay lengths that matter for that trip. A tight connection makes an hour-long delay worth examining even when a 15-minute delay would barely change the day.
