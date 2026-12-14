# Final Project – When should I fly to avoid delays?

[Run the dashboard in GitHub Codespaces](https://codespaces.new/kristadrako/bis634?quickstart=1&devcontainer_path=.devcontainer%2Fflight-dashboard%2Fdevcontainer.json)

In your codespace, open the **Ports** tab and select the globe icon beside **Flight Delay Dashboard** (port **8000**).

I wanted to know whether getting up for an early flight was worth it. I started with United flights from San Francisco to Chicago O’Hare, then expanded the dashboard to 82 routes between 11 U.S. airports. The notebook follows the original SFO to ORD example all the way from the monthly files to the comparison you see on the screen. [Analysis notebook](flight_analysis.ipynb)

To try it, choose two airports, then pick one airline or All airlines. Under Compare departures, select two cells to compare days, times, or both. With All airlines selected, each eligible flight on the route counts once, so an airline with more flights in a time slot contributes more to its rate. Departure reliability lets you see whether you’d still pick the same flight if you cared about an hour-long delay. Prediction check shows how well the June and July flights predicted what happened in August.

## Design document

### The flight data

I used the June, July, and August 2025 Reporting Carrier On-Time Performance files from the Bureau of Transportation Statistics (BTS). Each row is a scheduled flight. I could match the departure time someone chose when booking to how late or early that flight reached the gate. If a 9 a.m. flight didn’t take off until noon, I still wanted to count it as a morning flight. [BTS data profile](https://www.transtats.bts.gov/DatabaseInfo.asp?QO_VQ=EFD)

The three monthly ZIPs contained 1,845,381 rows for the whole country. I kept a row if both airports were among the eleven I chose (AUS, BDL, BOS, DCA, EWR, IAD, JFK, LAX, LGA, ORD, and SFO). That left 84,602 scheduled flights. I kept the directions separate because a Monday morning flight to Chicago and a Monday morning flight back to San Francisco follow different schedules. Of the 110 possible directions, 82 had flights in these files. The dashboard covers those nonstop routes. [Cleaned domestic data](data/processed/)

BTS publishes the files monthly and documents how airlines report gate times, cancellations, and diversions. I used the 2025 reporting instructions because the list of carriers can change. A flight sold under a major airline’s name may show up under the regional airline that reported it. The DOT catalog lists the domestic data as U.S. public domain, so I can share the cleaned records and results here. The fields I used contain no passenger names, personal itineraries, or protected health information. [2025 reporting instructions](https://www.bts.gov/explore-topics-and-geography/modes/aviation/number-39-technical-directive-reporting-time) · [Field definitions](https://transtats.bts.gov/DL_SelectFields.aspx?QO_fu146_anzr=b0-gvzr&gnoyr_VQ=FGJ) · [Catalog and license](https://data.amerigeoss.org/dataset/airline-on-time-performance-and-causes-of-flight-delays1)

#### San Francisco to Tokyo Haneda

My family lives in Tokyo, so I wanted to include flights from San Francisco to Haneda. The BTS files cover domestic flights, which meant I needed another source for this route. I used Cirium’s Historical Flight Status API and downloaded one direction and one UTC date at a time. I saved each response as I went. When I hit my quota partway through collecting the other directions, I could see exactly which dates I still needed. I haven’t confirmed that my account lets me share Cirium records or results, so I kept the Haneda data local and used BTS for the public examples and screenshots. [Cirium API documentation](https://developer.cirium.com/apis/cirium-sky-api/historical-flight-status) · [Cirium service terms](https://www.cirium.com/terms-and-conditions/)

A Sunday night flight from San Francisco can already be a Monday flight in UTC. I requested all the UTC dates that overlapped the study period, then used San Francisco time to put departures on the right weekday. For arrival delay I subtracted the scheduled gate arrival from the actual gate arrival, both in UTC. The script counts a repeated flight ID once, stops if its records disagree, and leaves the delay blank if a gate time is missing. It checks that each requested date has a response, although Cirium can still have missing flights within a date. For Haneda I combined weekdays and airlines because the individual groups were small. That makes the time windows easier to compare, but the morning and evening groups can include different airlines. [Retrieval script](retrieve_cirium.py) · [Haneda cleaning script](prepare_cirium.py)

### Cleaning the domestic files

I used the service date, reporting airline, flight number, route, and scheduled departure to identify each flight. I kept the arrival delay and the cancellation and diversion flags to tell what happened to it. Those nine source fields were enough for the dashboard. I’d need the original files to study what caused a delay or follow a particular aircraft.

I converted scheduled local departure times into minutes after midnight and grouped them into four six-hour windows. For example, 9:30 a.m. becomes minute 570 and goes in the 6 a.m. to noon group. I treated `2400` as midnight on the reported service date. Grouping flights gave me more observations to work with, at the cost of treating a 6:05 a.m. and an 11:55 a.m. departure alike.

To check for duplicates, I matched records by date, airline, flight number, route, and scheduled departure minute. Matching copies count once. If they disagree about what happened, I leave the group out because I can’t tell which record to trust. A correction to the scheduled time could still make one flight look like two. I found no duplicates or conflicts on the domestic routes I kept. I also checked for unusable dates, times, flight keys, and status flags. If only the delay was unreadable, I could still keep the flight in the scheduled count. [Cleaning script](flight_analysis.py)

Of the 84,602 scheduled flights, 81,848 completed the trip with a recorded arrival delay, 2,441 were canceled, and 313 were diverted. For the delay rate, I divided the number of flights that arrived at least as late as the selected cutoff by the number of completed flights with a recorded delay. That includes early arrivals. On SFO to ORD the range went from 44 minutes early to 1,559 minutes late. I kept both ends because even that longest delay counts as just one late flight.

When I included cancellations, each canceled flight added one to both the numerator and the denominator. I left out diversions because a stop at another airport changes the trip, even if the plane eventually gets to its destination. A completed flight with a missing delay would also stay out of the rate. This summer, every completed domestic flight I kept had a recorded delay. For SFO to ORD alone, that was 1,520 completed flights out of 1,568 scheduled, with 38 cancellations and 10 diversions. [SFO to ORD counts](data/processed/manifest.json)

I saved one CSV per route so a classmate can run the dashboard or look up a flight without setting up a database. Each CSV has eleven columns. Its JSON manifest holds the source filenames, monthly counts, exclusions, cleaning version, and SHA-256 checksums for the inputs and output. I didn’t record the original download date, so the checksums are how I can tell whether a later download matches my files. The cost of keeping everything in CSV is that Flask has to read the rows, convert the numbers, and build an index in memory each time it starts.

To repeat the cleaning, download the three original ZIPs into `final-project/data/raw/` and keep their filenames. Run `python flight_analysis.py --all-routes` from `final-project`. The notebook uses those same ZIPs and runs in order with a Jupyter kernel that has Matplotlib. [June ZIP](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2025_6.zip) · [July ZIP](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2025_7.zip) · [August ZIP](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2025_8.zip)

### United’s Monday flights from San Francisco to Chicago

Nine of United’s 37 Monday morning flights arrived at least 15 minutes late. In the evening it was seven out of 50. That works out to 24.3% in the morning and 14.0% in the evening. I used a heatmap because I can read across Monday to compare those two times, then read down the morning column if I could also fly Tuesday. Sorting all the flights from best to worst would make it harder to find the days that fit my plans.

![United SFO to ORD heatmap with Monday morning marked A and Monday evening marked B](screenshots/compare-departures.jpg)

*The Monday row shows the two departures side by side. Under A, 9/37 means nine late arrivals out of 37 morning flights.*

I only show a comparison rate when at least 20 flights qualify for that slot. With 20 flights, one more late arrival among those same flights moves the rate by five percentage points. Lowering the minimum would let one flight carry more weight. Raising it would hide more routes with infrequent service. A cell marked “Too few” still shows the counts. A dash means there were no scheduled flights in the data for that slot.

Two flights leaving on the same Monday can run into the same storm. To work out how much the gap could vary, I resampled service dates 1,000 times, keeping each Monday’s morning and evening flights together. For slots on different weekdays I resampled each set of dates separately. I used a fixed random seed and required six contributing dates per group and at least 900 usable draws to report a bootstrap interval.

The evening rate was about ten percentage points lower. The approximate 95% interval for evening minus morning ran from −27.34 to +5.19 points. In terms of 100 flights, that leaves room for about 27 fewer late arrivals in the evening or about five more. I’d be happy to take the evening flight if it fit my plans, but I wouldn’t move my trip for it.

I repeated the Monday comparison on all 82 domestic routes, using the airline with the most scheduled flights on each so more slots could reach the minimum. Morning had the lower rate on 32 routes and evening had the lower rate on six, including this one. The other 44 had too few eligible flights in one or both slots. Each route counts once here, regardless of how many flights it had.

### Longer delays and cancellations

A 15-minute delay might be fine if Chicago is my last stop. If I have a connection, I’d also want to know how often that flight was an hour late or canceled. I started at 15 minutes because that’s the BTS cutoff and repeated the comparison at 30 and 60 minutes. I checked each cutoff with and without cancellations. [BTS on-time tables](https://www.bts.gov/topics/airline-time-tables)

The Monday evening flight had the lower rate in all six comparisons, but its advantage got smaller for longer delays. With delays alone, the gap was 10.32 percentage points at 15 minutes and 4.81 points at an hour. All six intervals crossed zero. Changing the definition didn’t change which departure looked better that summer, but either one could still be the more reliable flight.

![United Monday delay rates compared at 15, 30, and 60 minutes, with and without cancellations](screenshots/departure-reliability.jpg)

*Below the middle line, B had fewer problems per 100 eligible flights. Above it, A did. Plotting each difference and its interval lets me see the direction and uncertainty without subtracting six pairs of bars.*

### Checking the estimates against August

I used June and July to estimate the chance of arriving at least 15 minutes late, then compared those estimates with what actually happened on 505 completed August flights from SFO to ORD. Holding August out meant that every estimate used only flights I could have seen before August began.

I compared two estimates for each flight. One used the airline’s delay rate on that route. The other used the airline’s rate for that departure window. If a window had fewer than 20 training flights, I used the airline’s rate. If the airline also had fewer than 20, I used the June and July rate across airlines on that route.

I wanted to score the probabilities themselves because both a 10% chance of delay and a 40% chance could be described as “likely to arrive on time.” I used the Brier score, which averages the squared gap between each estimate and the outcome (1 for a delay of at least 15 minutes, 0 otherwise). Lower scores mean the estimates were closer. Adding departure time moved the score from 0.18164 to 0.18145 on SFO to ORD. After seeing the gap on United’s Monday flights, I expected a bigger change. Knowing the time helped very little when I tried to predict a later month across all airlines on the route.

![Observed August delay rates and the two predictions for each departure window](screenshots/prediction-check.jpg)

*For afternoon flights, the airline-and-time estimate was 42.9%. The navy dot shows that 31.1% actually arrived late. I used separate dots because I had one estimate per six-hour window. Connecting them would suggest I knew how the rate changed hour by hour.*

Across the domestic routes, adding the window improved the August score on 43, made it worse on 32, and made no difference on five. Two routes had fewer than 20 eligible August flights and didn’t get an overall score. A tiny improvement and a large one each count as one route in those totals. In the graph, even a window with one August flight can have a dot, so the table beside it gives the count for each window.

### Checking my work

I checked that the flights I kept plus the exclusions added back up to the original count and that every retained flight ID appeared once. In the notebook, I tried a flight that landed exactly 15 minutes late to check that it counted at the cutoff. I also worked through cancellations and missing delays by hand. For the August test, I changed the August outcomes and checked that the estimates stayed the same. If they’d moved, I’d have used information from the month I was trying to predict. When Flask starts, it also checks the row count, route direction, and checksum against each manifest. [Notebook checks](flight_analysis.ipynb) · [Flask checks](app.py)

In the dashboard, you can use the keyboard to select a time slot. Each button has a visible focus outline and a screen-reader label with the day, time, counts, and whether it’s selected. A and B mark the two choices, and the tables give the values behind the dots if the colors are hard to tell apart. For the source and individual domestic flights behind a result, open “How the data got here.” [Dashboard controls](templates/index.html) · [Charts and tables](static/dashboard.js)

### Querying the API

I used the same Python functions in Flask and the notebook so I could check a dashboard result against the original analysis. With the dashboard running in Codespaces, this request gives me United’s Monday morning and evening comparison. [Flask routes](app.py) · [How the page requests results](static/dashboard.js)

```sh
curl 'http://127.0.0.1:8000/api/v1/analysis/compare?route=SFO-ORD&carrier=UA&a_day=Mon&a_window=06-12&b_day=Mon&b_window=18-24&threshold=15&outcome=delay'
```

Here’s the part of the response that fills the two cards, rounded for readability. The evening rate of `0.14` comes from 7 late arrivals out of 50 flights.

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

<details>
<summary>API endpoints and options</summary>

All six endpoints use `GET` under `/api/v1/` and return JSON. The `dataset_version` string identifies the route snapshot. The `result` object holds the answer. Rates run from 0 to 1, `_pp` means percentage points, and an unavailable estimate is `null`.

| Endpoint | Optional parameters | Where I use the result |
| --- | --- | --- |
| `metadata` | `route` | Airline dropdown and source details, including dates, cleaning counts, and minimum group size. |
| `data` | `route`, `carrier`, `weekday`, `window`, `limit`, `offset` | Flight details, 12 rows at a time on the dashboard. Returns `rows`, `total`, `limit`, and `offset`. API defaults are 50 rows (1–200 allowed) and offset 0. |
| `analysis/heatmap` | `route`, `carrier`, `threshold`, `outcome` | Counts, rate, and availability for 28 `cells`. The Haneda pilot also returns four pooled windows in `all_days`. |
| `analysis/compare` | Heatmap parameters plus the A/B slots | The two cards use `a`, `b`, and their difference and interval. `bootstrap_valid_draws` counts usable resamples. |
| `analysis/sensitivity` | `route`, `carrier`, A/B slots | Departure reliability plots six `scenarios` with counts, differences, intervals, and the lower-rate departure. `sign_reversal` records whether the ordering switches, or `null` with fewer than two usable differences. |
| `analysis/prediction` | `route`, `carrier` for test flights | Prediction check uses August counts and estimates in `by_window`, `test_n`, both Brier scores (`baseline_brier`, `expanded_brier`), their difference (`brier_delta`), and `fallback_counts`. The cutoff is fixed at 15 minutes. |

The default route is `SFO-ORD`. The heatmap, comparison, and sensitivity endpoints default to the route’s most frequent reporting airline. Use `carrier=all` to combine all reporting airlines on that route. Data and prediction include all airlines unless you specify an individual carrier. Omitting weekday or window on `data` includes every matching flight.

A defaults to Monday `06-12` and B to Monday `18-24`. Use `day=Tue` to change both weekdays, or set `a_day`, `a_window`, `b_day`, and `b_window` separately. Choose two distinct slots from `Mon` through `Sun` and `00-06`, `06-12`, `12-18`, or `18-24` in local departure time. The default is `threshold=15&outcome=delay`. The 15-, 30-, and 60-minute cutoffs are inclusive. `all` counts any positive delay, `under15` counts delays above zero and below 15 minutes, and `outcome=disruption` includes cancellations.

The nine text fields in a flight row are `record_id` (SHA-256 of the flight key), `service_date` (YYYY-MM-DD), `origin`, `destination`, `carrier`, `flight_number`, `weekday`, `departure_window`, and `status` (completed, canceled, or diverted). `scheduled_departure_minute` is a whole number from 0 to 1439. `arrival_delay_min` is negative for early arrivals, positive for late arrivals, and `null` if unknown.

A valid comparison with too few flights returns HTTP 200, `status="insufficient_data"`, and a `null` difference. An unknown carrier returns 404. An invalid parameter such as `data?limit=0` returns 400 with an `error` object containing a `code` and a `message`. The separate `GET /healthz` check returns `{"status":"ok"}` when Flask is running.

</details>

### What I’d change with more data

With a second summer, the first thing I’d change is how I clean the monthly ZIPs. Right now the script reads them a row at a time but keeps the selected flights and duplicate keys in memory. Twice as many months at similar traffic levels means roughly twice as many rows to scan. I’d process new months separately and save compressed Parquet files by route and month. That would save storage and let me rerun one month if BTS corrected a file.

With ten times as many flights, I’d expect a longer wait when the app starts or someone asks to see the flights behind a rate. Flask loads every route at startup, and even a request for 12 flights scans the selected route before returning that page. I’d load the requested route on demand and index the rows by carrier, day, and window. The heatmap could stay at 28 cells, and the browser would still only need one page of flight details at a time.

If several people picked the same departures, the server could end up running the same six bootstrap comparisons for each person. I’d save the daily counts so the dates stay paired and reuse a result when both the selections and the dataset version match. I’d measure startup memory, response times under simultaneous requests, and time to draw the chart before adding server workers. For Tokyo, the limit I actually hit was the number of API calls. I’d check how many route-days were still missing before requesting another direction.

### What one summer can tell me

United’s evening flights looked better on this route that summer. That still leaves open whether moving any particular flight to the evening would have helped. Airlines change their schedules, and a storm can affect several days, even though my bootstrap resamples individual dates. With more years of data, I’d update the fixed summer calendar and training dates, then repeat the prediction check one month at a time to see whether the results hold across seasons.

I’d also look at which flights drop out. If missing arrival times or diversions become more common on bad travel days, a window could start to look better just because fewer of its worst trips count. I’d check those counts by airline and time window and try the comparison again with diversions included as disruptions.

A renamed BTS column would stop the import. A change in units under the same column name would be easier to miss, so I’d compare the field definitions, delay ranges, carrier list, and status totals with a month I’d already checked. When replacing a domestic dataset, I’d release the CSV and manifest together, restart Flask, and expire any cached results for the old version. The Cirium files are also copies from the day I requested them. Checking for later corrections would use more of my quota.
