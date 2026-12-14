from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen
from shutil import copyfileobj

from app import COUNTY_FILES, DATA, POPULATION_FILE

NYT = "https://raw.githubusercontent.com/nytimes/covid-19-data/master"
SOURCES = {
    POPULATION_FILE: "https://www2.census.gov/programs-surveys/popest/datasets/2020-2021/counties/totals/co-est2021-alldata.csv",
    **{name: f"{NYT}/{name}" for name in [*COUNTY_FILES, "us-states.csv"]},
    "geojson-counties-fips.json": "https://raw.githubusercontent.com/plotly/datasets/master/geojson-counties-fips.json",
    "world_110m.json": "https://cdn.plot.ly/world_110m.json",
    "usa_110m.json": "https://cdn.plot.ly/usa_110m.json",
}


def download(item):
    name, url = item
    target = DATA / name
    if target.exists():
        return
    partial = Path(f"{target}.part")
    with urlopen(url, timeout=60) as response, partial.open("wb") as output:
        copyfileobj(response, output)
    partial.replace(target)
    print(f"Downloaded {name}")


if __name__ == "__main__":
    DATA.mkdir(exist_ok=True)
    with ThreadPoolExecutor() as workers:
        list(workers.map(download, SOURCES.items()))
