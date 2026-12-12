# Studio Exercise 9 – Flask and Plotly

## COVID-19 Dashboard

[Run the dashboard in GitHub Codespaces](https://codespaces.new/kristadrako/bis634?quickstart=1)

Sign in to GitHub and create or resume a codespace for this repository. The first launch downloads the data and may take a few minutes. If the dashboard does not open automatically, open the **Ports** tab and select the forwarded address for **COVID-19 Explorer** on port **8000**.

I used Flask and Plotly to explore reported COVID-19 cases and deaths in the U.S. I can click a county on the map or search for it by name to compare its trends with the state. Selecting a county zooms the map to its state. **Full U.S. map** returns to the national view. Hovering over a county shows its name, count, and last reporting date.

I used buttons for cases and deaths and for the county and state views so I could switch between them without reentering the dates. Under **Reporting period**, I can choose a year or enter a custom date range. **Reset** returns to New Haven County and shows cases for the full period.

### Los Angeles County vs California

Los Angeles County reported 3,723,182 cases through March 23, 2023. The steepest increase in cumulative cases occurred around January 2022 for both the county and the state. The 7-day average makes it easier to see when that wave peaked and how quickly new reports declined.

<img src="dashboard-cases.png" alt="Los Angeles County case count on hover, California comparison, 7-day averages, and national county rankings" width="900">

### Visualization reasoning

I used a choropleth map to show geographic patterns. Darker blues indicate larger increases over the selected dates. Gray areas have no matching data. I outlined the selected location on the map and placed its cumulative total above the graph. This lets me check the exact count and compare the trends without hovering over individual dates. On smaller screens, the graphs stack vertically.

Since state totals are usually much larger, I used separate y-axes. The solid blue line uses the left axis for the county, and the dashed maroon line uses the right axis for the state. This makes it easier to compare when cases rose, even when the counts were very different.

## Extensions

### Date range, cases and deaths, and county equivalents

I selected Baltimore city and switched to deaths for January 1–31, 2021. The map shows 115 deaths reported that month. The cumulative graph includes deaths reported before January, bringing the total to 819 by January 31.

I kept FIPS codes as text to preserve leading zeros and used the geographic names and area types in the boundary file. This distinguishes Baltimore city from Baltimore County and identifies places such as Orleans Parish and Juneau City and Borough.

<img src="dashboard-demo.png" alt="January 2021 death reports for Baltimore city and Maryland with the date and metric filters selected" width="900">

### State view, 7-day average, and Top 10 counties

I added a state view to explore statewide trends directly. In the example below, I selected California for January 2021. California reported 14,963 deaths that month, bringing its cumulative total to 40,928.

<img src="dashboard-state.png" alt="California selected on the state map with cumulative deaths and average daily deaths in January 2021" width="900">

I calculated the 7-day average by subtracting the cumulative count seven days earlier from the current count and dividing by seven. This smooths out day-to-day differences in reporting.

I used horizontal bars to leave room for county names. I divided each county’s increase in cases or deaths by its estimated 2021 population and multiplied by 100,000 before ranking the counties. This lets me compare counties of different sizes. For example, Loving County, Texas had 410 reported cases over the full period and an estimated population of 57. That works out to about 719,298 cases per 100,000 residents. Small populations can produce extreme rates, and case counts can include repeat infections.

The ranking includes counties and county equivalents in the 50 states and D.C. with a matching Census population and a positive increase during the selected dates. Hovering over a bar shows the rate, count, and population. The trend graphs show counts.

## Data Sources

- [U.S. Census Bureau – 2021 state and county population estimates](https://www2.census.gov/programs-surveys/popest/datasets/2020-2021/counties/totals/co-est2021-alldata.csv)
- [The New York Times – COVID-19 cases and deaths](https://github.com/nytimes/covid-19-data)
- [Plotly – County boundaries and FIPS codes](https://github.com/plotly/datasets/blob/master/geojson-counties-fips.json)
- [Plotly – U.S. state boundaries](https://cdn.plot.ly/usa_110m.json)

## Running the Dashboard

Run these commands from this folder with Python 3.10 or later. The download script skips existing files.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python download_data.py
python -m flask --app app run
```

Open [the dashboard](http://127.0.0.1:5000) in a browser.
