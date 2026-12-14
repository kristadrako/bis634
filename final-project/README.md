# Final Project – When should I fly to avoid delays?

[Run the dashboard in GitHub Codespaces](https://codespaces.new/kristadrako/bis634?quickstart=1&devcontainer_path=.devcontainer%2Fflight-dashboard%2Fdevcontainer.json)

In your codespace, open the **Ports** tab and select the globe icon beside **Flight Delay Dashboard** (port **8000**).

Would I get up early for a flight if it meant I was less likely to arrive late? I started with United flights from San Francisco to Chicago O’Hare. On Mondays from June through August 2025, **9 of 37 morning flights** arrived at least 15 minutes late. In the evening, it was **7 out of 50**. That made me curious whether I’d see the same pattern on another airline or in the other direction.

The notebook follows that one route from the raw files through the results. In the dashboard, you can try the same comparison on **82 routes between 11 U.S. airports**. [Analysis notebook](flight_analysis.ipynb)

## Try a comparison

Pick your departure airport, arrival airport, and airline. In **Compare departures**, choose two time slots in the heatmap. You can compare morning with evening on the same day, or keep the time and change the day. **Departure reliability** shows what happens if you care about a longer delay or a cancellation. **Prediction check** shows how well the earlier flights predicted delays in August. To see the individual flights behind a domestic comparison, open **How the data got here**.

## Design document

[Data and permissions](#where-the-data-came-from) · [Cleaning decisions](#what-i-kept-changed-and-counted) · [Results and screenshots](#three-analyses-and-what-i-learned) · [Validation and visual design](#how-i-checked-the-results-and-designed-the-display) · [API](#querying-the-api) · [Scalability](#what-would-change-with-more-data) · [Limitations](#limitations-and-failure-modes)

### Where the data came from

I downloaded the June, July, and August 2025 ZIP files from the Bureau of Transportation Statistics (BTS) Reporting Carrier On-Time Performance series. I wanted to know how often a scheduled morning flight arrived late. BTS gives me the scheduled departure and the difference between the scheduled and actual gate arrival for individual flights. That means a morning flight that ran late still belongs in the morning group. [BTS data profile](https://www.transtats.bts.gov/DatabaseInfo.asp?QO_VQ=EFD)

**Why did I keep about 85,000 flights?** The three files had 1,845,381 rows for the whole country. I kept a flight if both airports were in the dashboard (AUS, BDL, BOS, DCA, EWR, IAD, JFK, LAX, LGA, ORD, and SFO). That left **84,602 scheduled flights**. I counted each direction separately because the return trip can have a different schedule. Of the 110 possible directions, 82 had records that summer. The results cover nonstop flights reported for those airports. A trip with a connection would raise a different question, including whether there was time to make the next flight. [Cleaned domestic data](data/processed/)

**What can I share?** The DOT catalog lists the BTS data as U.S. public domain, so I can share the cleaned domestic flights and the results here. The fields I use describe the flight and airline. They contain no passenger names, individual travel histories, or protected health information. BTS publishes monthly files and explains how airlines report gate times, cancellations, and diversions. I checked the reporting rules for 2025 because the carrier list can change. If you booked through a major airline, the flight may appear under the regional airline that reported it. [DOT catalog record](https://data.amerigeoss.org/dataset/airline-on-time-performance-and-causes-of-flight-delays1) · [2025 reporting instructions](https://www.bts.gov/explore-topics-and-geography/modes/aviation/number-39-technical-directive-reporting-time) · [BTS field definitions](https://transtats.bts.gov/DL_SelectFields.aspx?QO_fu146_anzr=b0-gvzr&gnoyr_VQ=FGJ)

**How I saved the data.** I saved one CSV per route. It’s easy to open one and find the same flight I’m looking at in the dashboard. Each CSV has eleven columns and a small JSON file, called a manifest, with the source filenames, monthly counts, cleaning version, exclusions, and SHA-256 checksums. I didn’t record the original download date. If BTS revises a file under the same name, the checksum lets me tell whether I have the version I used here. The CSVs in this repo let a classmate run the dashboard without setting up a database. The tradeoff is that Flask has to read the files, convert the numbers, and organize the rows in memory when it starts. [Cleaning script](flight_analysis.py) · [SFO–ORD manifest](data/processed/manifest.json)

To repeat the cleaning, put the three original ZIPs in `final-project/data/raw/` with their original filenames. From `final-project`, run `python flight_analysis.py --all-routes`. To follow the SFO–ORD analysis step by step, use the same ZIPs and run the notebook cells in order with a Jupyter kernel that has Matplotlib. [June ZIP](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2025_6.zip) · [July ZIP](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2025_7.zip) · [August ZIP](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2025_8.zip)

#### What about flights to Tokyo?

BTS’s domestic on-time files don’t cover San Francisco to Tokyo Haneda, so I tried Cirium’s Historical Flight Status API. With my credentials, I could request one route for one UTC date at a time. I saved each response locally so I could pick up where I left off. I hit my quota while collecting other directions. My account allowed me to retrieve the data, but I haven’t confirmed permission to share the records or results. That’s why the public dashboard examples and screenshots use BTS. [Cirium API documentation](https://developer.cirium.com/apis/cirium-sky-api/historical-flight-status) · [Cirium service terms](https://www.cirium.com/terms-and-conditions/)

For SFO to Haneda, a late Sunday departure in California can already be a Monday in UTC. I collected every UTC date that overlapped the summer, then used the scheduled departure in San Francisco time to assign the weekday. To calculate arrival delay, I subtracted the scheduled gate arrival from the actual gate arrival in UTC. I counted a repeated flight ID once, stopped if its records disagreed, and left the delay blank when a gate time was missing. The script checks that every requested date has a response, although a response can still be missing flights. In the local Haneda view, I combined days and airlines so there were enough flights to compare times of day. The airlines flying in the morning can differ from the ones flying at night, which limits what I can say about timing alone. [Retrieval script](retrieve_cirium.py) · [Haneda cleaning script](prepare_cirium.py)

### What I kept, changed, and counted

I kept the service date, reporting airline, flight number, origin, destination, scheduled departure, arrival delay, and the canceled and diverted flags. Those nine fields were enough to identify each flight and answer my booking question. I’d go back to the original files to study a particular aircraft or the reported cause of a delay.

| Decision | How it affects the comparison |
| --- | --- |
| Use the scheduled time at the departure airport | A 9:30 a.m. departure becomes minute 570 and goes in the 6 a.m. to noon window. I treated `2400` as midnight on the reported service date. Four six-hour windows gave me enough flights to compare, but they also put a 6:05 flight and an 11:55 flight in the same group. |
| Check the fields that identify a flight | I left out records with an unusable date, flight key, departure time, or status. If only the arrival delay was unreadable, I could still count the scheduled flight. The manifest records what was excluded so I can see if a later month loses more rows. |
| Count a flight once | I matched records by date, airline, flight number, route, and scheduled departure minute. When repeated rows agreed, I kept one. If they disagreed about the outcome, I left them out because I couldn’t tell which to trust. A corrected departure time could make the same flight look like two. I found no duplicates or conflicts on the routes I kept. |
| Keep early arrivals and long delays | On SFO to ORD, flights ranged from 44 minutes early to 1,559 minutes late. An early arrival belongs in the count of flights that made the trip. The longest delay counts as one late flight at every cutoff, so it can’t pull the rate up the way it would pull up an average delay in minutes. |
| Show a comparison rate once 20 flights qualify | With 20 flights, changing just one arrival from on time to late moves the rate by five percentage points. I still show the counts for smaller groups. A lower minimum would let one flight change the result more. A higher one would hide more of the less frequent routes. |

**Which flights go into the percentage?** For delays only, I count how many flights arrived at least 15, 30, or 60 minutes late, depending on the setting. I divide that count by all completed flights with a recorded arrival delay, including the early ones. If I count cancellations, each canceled flight adds one to both numbers. I leave diversions out of both calculations because a stop at another airport changes the trip, even if the plane eventually reaches its destination. A completed flight with an unknown arrival delay also stays out because I can’t tell if it met the cutoff.

Of the **84,602** scheduled domestic flights, **81,848** completed the trip and had a recorded delay, **2,441** were canceled, and **313** were diverted. Every completed flight in this summer’s domestic data had a recorded delay. On SFO to ORD alone, the same breakdown was 1,520 completed, 38 canceled, and 10 diverted out of 1,568 scheduled. [SFO–ORD cleaning counts](data/processed/manifest.json)

### Three analyses and what I learned

#### 1. Would I pick the morning or evening flight?

On the Monday row below, A is United’s morning flight window from San Francisco to Chicago O’Hare (6 a.m. to noon). B is the evening window (6 p.m. to midnight). The **9 out of 37** and **7 out of 50** work out to **24.3%** in the morning and **14.0%** in the evening. That’s about ten fewer late arrivals per 100 evening flights at the 15-minute cutoff. If I could travel on Tuesday instead, I could read down the morning column and see how Tuesday compares with Monday. That’s why I used a heatmap. A list sorted by delay rate would make it harder to follow the days and times I could actually fly.

![United flights from SFO to ORD with Monday morning marked A and Monday evening marked B](screenshots/compare-departures.jpg)

*A and B mark the two Monday departures. The percentage tells me how often flights were late. The count underneath tells me that the morning rate came from 37 flights and the evening rate from 50.*

How much would I trust that gap? Two flights leaving on the same Monday can both run into the same storm. For my bootstrap interval, I resampled whole service dates 1,000 times. Each time I drew a Monday, I kept its morning and evening flights together. When comparing different weekdays, I resampled each weekday’s dates separately. I used a fixed random seed so someone repeating the analysis gets the same interval. Each group needs at least six dates with eligible flights, and at least 900 draws need a usable rate on both sides.

For evening minus morning, the approximate 95% interval ran from **−27.34 to +5.19 percentage points**. In everyday terms, that ranges from about 27 fewer late arrivals per 100 evening flights to about five more. I’d take the evening flight if it fit my plans. With this many flights, I wouldn’t rearrange my day for it.

I tried the same Monday comparison on every domestic route, using the airline that reported the most scheduled flights on each. I used the busiest reporting airline so I’d have a better chance of finding 20 eligible flights in both windows. Of the **38 routes** that qualified, morning had the lower delay rate on **32**. Evening had the lower rate on **6**, including this one. The other **44 routes** had too few flights in one or both windows. That’s a count of routes where the observed rate was lower. A busy route and a quieter route each count once.

#### 2. Would I pick the same flight if I cared more about a long delay?

If I’m trying to make a connection, a flight that arrives an hour late matters more to me than one that’s 15 minutes late. I used 15 minutes as my starting point because that’s the BTS cutoff, then tried 30 and 60 minutes. I ran each comparison twice, once for delays and once counting cancellations too. A canceled flight would matter to someone making that connection, yet it disappears from a calculation based only on flights that arrived. [BTS on-time tables](https://www.bts.gov/topics/airline-time-tables)

For those United flights, evening had the lower rate all six ways. Looking just at delays, the gap fell from **10.32 percentage points** at 15 minutes to **4.81 points** at an hour. All six intervals crossed zero. I’d describe that as a pattern in the flights we saw that summer. Changing how I counted delays didn’t flip the result, but there’s still room for morning to be the more reliable choice.

![United Monday departures compared at 15, 30, and 60 minutes, including and excluding cancellations](screenshots/departure-reliability.jpg)

*Below the middle line, B had fewer problems per 100 eligible flights. Above it, A did. All six dots are below the line, but each interval reaches across it. Plotting the gaps directly saves the reader from having to subtract six pairs of bars.*

#### 3. Would knowing the departure time have helped me book in August?

I used June and July to estimate the chance of arriving at least 15 minutes late, then checked those estimates against **505 completed August flights** on SFO to ORD. I kept August separate because that’s the order I’d have the information when booking. I wanted a probability because a flight with a 10% chance of delay and one with a 40% chance could both be described as “likely to arrive on time.”

My first estimate used the airline’s delay rate on that route. My second used its rate for the departure window. A group needed 20 earlier flights for its own estimate. For a smaller window, I used the airline’s rate. If the airline also had fewer than 20 flights, I used the June–July rate across airlines on that route. That let me score the same August flights both ways, even for airlines with thin schedules.

For each August flight, I took the predicted probability, subtracted the outcome (1 if it was at least 15 minutes late, 0 otherwise), and squared the difference. The average of those squared differences is the **Brier score**. Lower is better. On SFO to ORD, adding the window changed the score from **0.18164 to 0.18145**. I was surprised by how small that change was after seeing the gap on United’s Monday flights. The Monday result described two groups of United flights over the summer. Here I was asking whether departure time helped predict a later month across airlines and all four windows.

![August delay rates alongside estimates using the airline alone and the airline plus departure window](screenshots/prediction-check.jpg)

*For afternoon flights, the estimate using airline and time was 42.9%, while 31.1% actually arrived late. The closer a colored dot is to the navy dot, the closer that estimate came. I used dots because each estimate covers a six-hour window. A line would suggest I knew how the risk changed hour by hour.*

Across the domestic routes, adding departure time improved the August score on **43 routes**, made it worse on **32**, and made no difference on **5**. Two more had fewer than 20 eligible August flights, so I didn’t report an overall score for them. Those counts tell me how often the extra detail helped, but a tiny improvement counts the same as a large one. On SFO to ORD, the improvement gave me little reason to switch flights based on time of day alone.

### How I checked the results and designed the display

I checked that the flights I kept and the rows I excluded added up to the number I started with, and that each cleaned flight ID appeared once. In the notebook, I tried a flight that landed exactly 15 minutes late to make sure the cutoff included it. I also tried cancellations and missing delays so I could check both parts of the fraction by hand. For the prediction check, I changed the August outcomes and made sure the estimates learned from June and July stayed the same. When Flask starts, it checks each route’s file checksum, flight count, and direction before serving it. [Notebook checks](flight_analysis.ipynb) · [Flask checks](app.py)

I wanted someone to be able to read the results even if the colors were hard to tell apart. In the heatmap, A and B mark the selected times, and each available cell gives the rate and counts. A dash means there were no scheduled flights in the data. “Too few” means flights were scheduled but fewer than 20 could be counted. The cells work with a keyboard, show which button has focus, and have screen-reader labels for the weekday, time, counts, and selection. [Dashboard controls](templates/index.html)

Beside the reliability and prediction graphs, tables give the numbers behind the dots. That matters in the prediction view, where even a window with one August flight can have a dot. The 20-flight minimum there applies to the **overall score** for the route or airline. I’d look at the count before reading much into an individual window. [Charts and tables](static/dashboard.js)

### Querying the API

When I pick Monday morning and Monday evening on the dashboard, the browser sends those two choices to Flask. Flask uses the same Python functions I used in the notebook to count the flights, calculate the rates, and work out the interval. That means I can check a number on the screen by asking the API for the same comparison. If I pick a different flight while the page is loading, the browser cancels the old request so I see the result for my latest choice. [Flask routes](app.py) · [Browser requests](static/dashboard.js)

To try the United example yourself, run this in the terminal while the dashboard is running in Codespaces. It asks how often the Monday morning and evening SFO to ORD flights arrived at least 15 minutes late.

```sh
curl 'http://127.0.0.1:8000/api/v1/analysis/compare?route=SFO-ORD&carrier=UA&a_day=Mon&a_window=06-12&b_day=Mon&b_window=18-24&threshold=15&outcome=delay'
```

Here’s the part of the JSON response behind the two results cards, with the numbers rounded. In `a`, you can see where the morning rate came from. Nine of the 37 flights were late, which gives a rate of about 0.243, or 24.3%. The `dataset_version` string identifies the copy of the data used for that answer.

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

Each of the six endpoints uses `GET` under `/api/v1/`, so you can share a query by copying its URL. Every successful response includes `dataset_version` and a `result` object. Rates range from 0 to 1, and `_pp` means percentage points. A rate of zero means there were enough flights to calculate the rate and none met the cutoff. A `null` rate means the estimate is unavailable.

| Endpoint and example | What you can choose | What the dashboard gets back |
| --- | --- | --- |
| `metadata?route=SFO-ORD` | `route` | The airline list for the dropdown, source and dates, cleaning counts, and minimum group size. For SFO to ORD, `included` is 1568, `minimum_flights` is 20, and `default_carrier` is `"UA"`. |
| `data?route=SFO-ORD&limit=1` | `route`, `carrier`, `weekday`, `window`. Use `limit` for the page size (default 50, range 1–200) and `offset` for how many rows to skip (default 0). | The flight details panel asks for 12 rows at a time. The response includes the list of `rows` plus `total`, `limit`, and `offset`. This one-row example returns United flight 1482 on June 1, the first of 1,568 flights. |
| `analysis/heatmap?carrier=UA&threshold=15` | `route`, `carrier`, `threshold` (default 15), `outcome` (default `delay`). | The 28 `cells` in the grid. Each has counts, a `rate`, and an `available` flag. For Monday morning, `event_n=9` and `eligible_n=37`. The local Haneda pilot also returns the four time windows pooled across days and airlines in `all_days`. |
| `analysis/compare?carrier=UA&day=Mon` | The heatmap filters plus the two departures. | The summaries for `a` and `b`, the gap (`difference_pp`), and the two ends of the interval (`ci95_pp`, or `null` when unavailable). `bootstrap_valid_draws` counts the usable resamples. `status` tells the page whether it can compare the rates. |
| `analysis/sensitivity?carrier=UA&day=Mon` | `route`, `carrier`, and the two departures. | Departure reliability uses six `scenarios`. Each gives the cutoff, outcome, eligible counts, gap, interval, which departure had the lower rate (A, B, or `null`), and status. `sign_reversal` tells you whether the ordering switched across definitions. It’s `false` for this pair and `null` if fewer than two differences are available. |
| `analysis/prediction?route=SFO-ORD` | `route` and optional `carrier` for the test flights. The cutoff is always 15 minutes. | Prediction check gets the August count (`test_n`, here 505), the two scores (`baseline_brier`, `expanded_brier`), and their difference (`brier_delta`). The scores and difference can be `null`. `by_window` gives the flight counts, observed rates, and mean estimates. `fallback_counts` tells you how often a group needed a broader estimate. |

**Trying another selection.** All parameters are optional. The default route is `SFO-ORD`. If you leave out `carrier`, the heatmap, comparison, and sensitivity endpoints use the airline with the most scheduled flights on that route. The data and prediction endpoints include all airlines. Leaving out a weekday or time filter on `data` includes every matching flight.

Departure A defaults to Monday `06-12` and B to Monday `18-24`. To compare two Tuesdays, set `day=Tue`. To choose the slots separately, use `a_day`, `a_window`, `b_day`, and `b_window`. Pick two different slots. Weekdays run from `Mon` through `Sun`. The windows are `00-06`, `06-12`, `12-18`, and `18-24` in local departure time.

On the heatmap and comparison endpoints, `threshold=15`, `30`, or `60` counts flights at least that many minutes late. The API also accepts `all` for any positive delay and `under15` for a delay greater than zero but under 15 minutes. Use `outcome=disruption` to count cancellations too.

**Reading one flight record.** I use `record_id` (a SHA-256 hash of the flight key) to identify a row. The other text fields are `service_date` (YYYY-MM-DD), `origin`, `destination`, `carrier`, `flight_number`, `weekday`, `departure_window`, and `status` (completed, canceled, or diverted). `scheduled_departure_minute` counts whole minutes since midnight at the origin, from 0 to 1439. `arrival_delay_min` is the number of minutes late or early. An early arrival has a negative value, and a missing delay is `null`.

**When a comparison is unavailable.** If you pick two valid slots and one has too few flights, the request succeeds (HTTP 200). The result gives `status="insufficient_data"` and a `null` difference, so you can still see the counts. An unknown carrier returns HTTP 404. A request like `GET /api/v1/data?limit=0` returns HTTP 400 with `{"error":{"code":"invalid_parameter","message":"Use a limit from 1 through 200 and a nonnegative offset."}}`. To check that Flask is running, use `GET /healthz`, which returns `{"status":"ok"}`.

### What would change with more data?

**If I added another summer,** I’d want to clean the new months without reading all the old ZIPs again. Right now I read each archive a row at a time, but I keep the selected flights and their duplicate keys in memory. With similar traffic, twice as many months means about twice as many rows to read and more CSV data to store. I’d save compressed Parquet files by route and month and keep a checksum for each release. Since the service date is part of the flight key, I could still check for duplicates within each month.

**At ten times as many flights,** the first thing a traveler might notice is a slow start or a wait after clicking a time slot. Flask currently loads every route into memory at startup. Even when someone asks for just 12 flights, it scans the selected route before taking that page. I’d load only the route and months requested and index the flight details by route, carrier, weekday, and window. The browser could keep showing 12 rows at a time and the same 28 heatmap cells.

**If several people picked the same flights,** the server could repeat the same six sets of resampling calculations. I’d save the daily counts and reuse a comparison when the route, airline, slots, cutoff, outcome, and dataset version all match. Keeping the dates would let me resample two departures from the same Monday together. I’d measure startup memory, how long several requests take at once, and how long the browser takes to redraw before deciding whether to add server workers.

For Cirium, adding a route or more dates also uses more of my API quota. I can count the route-days I’m missing before a run and reuse the responses I already saved. Until I have the full date range, I’d leave that route out of a summer comparison.

### Limitations and failure modes

| What could change? | What I’d check before trusting the result |
| --- | --- |
| The airline changes its schedule, or next summer has different weather. | This was one summer. I can see when delays happened, but I can’t tell whether moving a particular flight to the morning would have prevented its delay. Resampling dates helps with flights caught in the same storm on one day. A storm can also last several days. I’d repeat the prediction check on later months and across seasons. The training split and the calendar I resample are fixed to summer 2025, so I’d update both before adding a year. |
| More flights are diverted or have no arrival time. | If that happens mostly on bad travel days, the remaining arrivals can make a time slot look better than it was. I’d compare the missing, canceled, and diverted counts by airline and window with an earlier release, then try counting diversions as disruptions to see if my choice changes. |
| BTS changes a field or a reporting airline. | A missing column stops the import. A field with the same name but different units is easier to miss. I’d check the field definitions, delay ranges, status totals, and carrier list against a month I already understand before updating the cleaning version. |
| The dashboard keeps showing an older file. | Flask keeps the data it loaded at startup. For an update, I’d release the CSV and its matching manifest together, restart the app, and clear any saved results tied to the older version. A saved Cirium response can also predate a correction. Checking it again takes access and quota. |

If I were booking that United flight with a tight connection, I’d look first at how often each departure arrived an hour late or was canceled. The evening flight came out ahead on both the short-delay and long-delay comparisons, but the gap got smaller at an hour. For this route, I’d give myself enough time for the connection either way.
