# Final Project – When should I fly to avoid delays?

I started with a choice I might actually face when booking a flight. If I’m flying United from San Francisco to Chicago on a Monday, is it worth getting up early for a morning flight? From June through August 2025, **9 of 37 morning flights** arrived at least 15 minutes late, compared with **7 of 50 evening flights**. The evening flights had the lower delay rate that summer, but the sample leaves room for either time to be more reliable.

I built a dashboard so someone can ask the same question about their own route, airline, and days of travel. The [analysis notebook](flight_analysis.ipynb) walks through SFO to Chicago O’Hare. The dashboard extends that analysis to 82 directional routes between 11 U.S. airports.

## Running the dashboard

### Run online with GitHub Codespaces

The cleaned domestic flight data is included in the repository. You can run the dashboard entirely in your browser with a GitHub account that has access to this repository and Codespaces.

1. [Open this project in GitHub Codespaces](https://codespaces.new/kristadrako/bis634/tree/main). Sign in if prompted, then click **Create codespace**.
2. The repository also starts the Exercise 9 dashboard on port 8000. To launch the flight dashboard on port **8001**, return to the Codespaces editor and choose **Terminal → New Terminal**. Paste this block into the terminal and press Enter.

   ```sh
   cd final-project
   python3 -m venv .venv
   .venv/bin/python -m pip install -r requirements.txt
   .venv/bin/python -m flask --app app run --host=0.0.0.0 --port=8001
   ```

3. When Flask starts, click **Open in Browser** in the port notification. If you miss it, open the **Ports** tab next to **Terminal** and click the globe beside **8001**. If port 8001 is missing, choose **Forward a Port** and enter `8001`. [GitHub’s port-forwarding guide](https://docs.github.com/en/codespaces/developing-in-a-codespace/forwarding-ports-in-your-codespace)
4. Keep the terminal running while you explore. When you finish, open [Your codespaces](https://github.com/codespaces), find this project, and choose **… → Stop codespace**.

### Run on your computer

From the root of the BIS 634 repository, run the following commands.

```sh
cd final-project
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m flask --app app run --port 8000
```

Open [the dashboard on your computer](http://127.0.0.1:8000/).

### Try a comparison

Start with **Compare departures** and pick two cells in the heatmap. **Departure reliability** checks whether your choice holds up under different definitions of a delay. **Prediction check** asks whether knowing the time of day helped on a later month of flights. Open **How the data got here** to see the source, cleaning counts, and individual flights behind a domestic selection.

## Where the data came from

I used the Bureau of Transportation Statistics (BTS) monthly Reporting Carrier On-Time Performance files. The three archives contain **1,845,381 input rows**. I kept **84,602 flights** on the selected domestic routes. For SFO to ORD alone, there were 1,568 scheduled flights across all reporting airlines. Of those, 1,520 completed the route, 38 were canceled, and 10 were diverted. Counting scheduled flights first makes it possible to see what drops out of a delay calculation. [BTS data profile](https://www.transtats.bts.gov/DatabaseInfo.asp?QO_VQ=EFD) · [SFO–ORD source manifest](data/processed/manifest.json)

**Permissions and coverage.** The DOT catalog record identifies the domestic dataset as U.S. public domain, so I can share the domestic flight records and results with the class. Each row describes a scheduled flight. The fields I use contain no passenger identities, itineraries tied to individuals, or health information. BTS documents the fields and publishes monthly files. Coverage depends on which carriers report, and the reporting airline can differ from the name on a passenger’s ticket. [DOT catalog metadata mirrored by AmeriGEOSS](https://data.amerigeoss.org/dataset/airline-on-time-performance-and-causes-of-flight-delays1) · [BTS field definitions](https://transtats.bts.gov/DL_SelectFields.aspx?QO_fu146_anzr=b0-gvzr&gnoyr_VQ=FGJ)

**Reproducing the domestic data.** Download the original [June](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2025_6.zip), [July](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2025_7.zip), and [August](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2025_8.zip) archives. Keep the filenames and place the ZIPs in `final-project/data/raw/`. From `final-project`, run `python flight_analysis.py --all-routes` to rebuild the domestic snapshots. To reproduce the notebook, use a Jupyter kernel with Matplotlib and run the cells in order with the same three ZIPs present.

I kept one CSV per route because each flight has the same small set of fields and I can inspect a record without a database. Each CSV has a JSON manifest for the source filenames, SHA-256 checksums, cleaning version, exclusions, and output checksum. This matters if BTS revises a monthly file. The original retrieval date was not recorded, so the hashes identify the exact inputs. [Cleaning code](flight_analysis.py) · [Processed snapshots](data/processed/)

**International extension.** BTS domestic on-time records don’t cover SFO to Tokyo Haneda. For that route I used Cirium historical flight status, retrieved by route and UTC date. The preparation script checks for a complete set of responses, converts scheduled departures to San Francisco time, and computes arrival delay from scheduled and actual gate arrivals. The local Haneda view pools weekdays and airlines because individual groups are small. A quota limit interrupted collection for other directions. The public portfolio uses BTS for its shared data, screenshots, and worked examples. The Cirium snapshot stays local, and sharing it or its outputs depends on the account’s license. [Retrieval code](retrieve_cirium.py) · [Haneda preparation](prepare_cirium.py)

## What I kept, changed, and counted

| Decision | Why I made it and what it costs |
| --- | --- |
| Keep route direction and the reported service date | SFO to ORD and ORD to SFO have different schedules. I use the origin’s local scheduled departure time because that is the time a traveler chooses when booking. |
| Convert local HHMM to minutes, then four six-hour windows | A scheduled 09:30 departure becomes minute 570 and falls in the morning group. I treat 2400 as midnight on the reported service date. The wide windows give me more flights to compare, but they hide differences between flights near opposite ends of a window. |
| Validate dates, flight keys, times, and status flags | I exclude records I cannot assign to a flight and time reliably. I count exclusions so that a change in data quality is visible. A malformed delay can stay in the scheduled count with its delay marked missing. |
| Collapse exact duplicates and drop conflicting versions | I identify a flight by date, carrier, flight number, direction, and scheduled departure minute. If versions disagree, picking one would give an arbitrary outcome. Dropping the group costs an observation. |
| Keep early arrivals and very long delays | On SFO to ORD, recorded delays ranged from 44 minutes early to 1,559 minutes late. I kept both. The threshold analysis counts a late flight once, so one unusually long delay cannot dominate the rate. |
| Keep separate counts for completed, canceled, and diverted flights | For delays only, I divide late arrivals by completed flights with a recorded delay. With cancellations included, a canceled flight adds one to both numerator and denominator. Diversions and unknown arrival delays stay out of both rates. A traveler who considers a diversion a failed trip would want a broader measure. |
| Require 20 eligible flights to display a rate | A single flight moves a group of 20 by five percentage points. I still show counts for smaller groups and distinguish them from a time when no flight was scheduled. Even a displayed rate can have wide uncertainty. |

## Three analyses and what I learned

### 1. Compare two departures

I compared United’s Monday morning departures (6 a.m. to noon) with Monday evening departures (6 p.m. to midnight) from SFO to ORD. At the 15-minute cutoff, **24.3%** of morning flights and **14.0%** of evening flights arrived late. That works out to about ten fewer late arrivals per 100 eligible evening flights. The approximate 95% interval for evening minus morning ran from **−27.34 to +5.19 percentage points**. On these data, I wouldn’t change a trip just to get the evening flight.

Flights on the same date can share weather and airport congestion. To estimate uncertainty, I resampled service dates 1,000 times, keeping morning and evening paired when they fell on the same weekday. For different weekdays I resampled each weekday’s dates separately. I used a fixed seed so the result is reproducible. The code requires six contributing dates per group and at least 900 valid draws to report an interval.

![United SFO to ORD weekday heatmap with Monday morning and evening selected](screenshots/compare-departures.jpg)

*The grid shows all seven weekdays at once. The A and B labels mark the two selected departures. Counts beneath each percentage show how much evidence went into it.*

### 2. Does the choice hold up for longer delays or cancellations?

I repeated the same comparison at 15, 30, and 60 minutes, first using delays alone and then adding cancellations. The evening departure had the lower rate in all six comparisons. The size of its advantage changed. With delays alone it was **10.32 percentage points** at 15 minutes and **4.81 points** at an hour. All six intervals crossed zero. The result was consistent across definitions, but still uncertain across dates.

![Six comparisons of United Monday departures at three delay cutoffs, with and without cancellations](screenshots/departure-reliability.jpg)

*Each dot is an evening-minus-morning difference. A line through zero means the data leave room for either departure to have the lower rate. The table gives the exact differences and intervals.*

### 3. Does knowing the departure time help predict a later delay?

I used June and July flights to estimate the chance of arriving at least 15 minutes late. One estimate used the airline alone. The other used the airline and time window. When a training group was too small, I used the airline rate, then the overall training rate if needed. I checked both estimates on the same **505 eligible August flights** across airlines on SFO to ORD.

I used the Brier score, the average squared distance between a predicted probability and the actual outcome (0 or 1). Lower is better. Adding the time window moved the score from **0.18164 to 0.18145**. That surprised me given the morning–evening gap above. The two results answer different questions. One compares two particular United departures over the summer. The other asks whether time of day consistently improved predictions across airlines and windows in a later month.

![Observed August delay rates and estimates using the airline alone or the airline and departure window](screenshots/prediction-check.jpg)

*The navy dots show what happened in August. For afternoon departures, adding the time window pushed the estimate up to 42.9%, while 31.1% actually arrived late. A small overall improvement can include windows where the estimate got worse.*

## How I checked the results and designed the display

I reconciled retained flights plus exclusions to the original record count and checked that every retained record ID was unique. The notebook uses small examples at the cutoffs to check inclusive thresholds, cancellations, and missing delays. I also changed the August outcomes and checked that the model estimates stayed the same. That catches a prediction accidentally using information from the test month. The app checks each route’s row count, direction, and file checksum when it starts. [Notebook checks](flight_analysis.ipynb) · [Flask implementation](app.py)

I chose a heatmap because a traveler can scan one weekday across four windows or follow one window down the week. A ranking would hide those two relationships and could overemphasize a small group. The cells include numbers, A/B labels, and text for missing results. For prediction I used separate dots because the time windows are categories. Drawing a continuous line would suggest an estimate for every hour. Numeric tables, keyboard controls, and chart labels provide other ways to read the results. The dashboard sends the selected parameters to Flask and draws the returned values. The same results are available directly through the API. [Dashboard JavaScript](static/dashboard.js)

## Querying the API

All six data endpoints below accept `GET`. The base path is `/api/v1/`. Every successful response has a string `dataset_version` and a `result` object. Rate fields are fractions from 0 to 1. Differences ending in `_pp` are percentage points. A missing estimate is JSON `null`. To try the default comparison, leave Flask running and run this command in a second terminal. In Codespaces, open the second terminal in the same codespace and use port `8001` in the example below.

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

## What would change with more data?

| If the dataset grows | What I would change |
| --- | --- |
| At twice the volume, the cleaner scans about twice as many raw rows. With similar route coverage, it also holds about twice as many flight records and duplicate keys. Flask reads and checks every route before serving the first request. | Process each new month separately, write partitions by route and month, and index the flight key for duplicate checks. Load the requested partitions on demand. |
| At ten times the volume, scanning route records for every prediction or data page adds latency. Departure reliability also runs six date-based bootstraps per request, and two users can request the same comparison. | Store daily event and eligible counts by route, carrier, weekday, window, cutoff, and outcome. Cache comparisons by dataset version and selected parameters so a refreshed snapshot gets fresh results. |
| The heatmap stays at 28 cells, but sending or rendering an entire flight history would make the page slow. Cirium acquisition also consumes quota for each new route-day. | Keep the browser’s current page size (12 flights) and move filtering and pagination into an indexed database. Continue caching completed Cirium requests and verify coverage before displaying a route. |

**What could change the conclusion?** One summer includes a particular mix of schedules, carriers, weather, and congestion. Those can all change together. A morning–evening difference on one route cannot establish that changing the time caused it. Missing arrival times could also cluster on the worst travel days. I would repeat the prediction check on additional held-out months and compare missingness by time window before using it to make a broader recommendation. A renamed provider field would stop the current import. A field whose meaning changes but keeps its name would need an updated definition and a new cleaning version.
