"""Measure full sorts and plot median wall-clock time at each input size."""
import csv
import random
from functools import partial
from pathlib import Path
from statistics import median
from time import perf_counter

from parallel_sort import alg2, parallel_alg2

HERE = Path(__file__).resolve().parent
SIZES = [2**power for power in range(12, 23, 2)]
REPEATS = 3
METHODS = {
    "Serial": alg2,
    "4 workers": partial(parallel_alg2, num_workers=4),
    "8 workers": partial(parallel_alg2, num_workers=8),
}


def benchmark():
    times = {name: [] for name in METHODS}
    with (HERE / "timings.csv").open("w", newline="") as output:
        writer = csv.writer(output)
        writer.writerow(["size", "trial", "method", "seconds"])
        for size in SIZES:
            samples = {name: [] for name in METHODS}
            for trial in range(REPEATS):
                rng = random.Random(634 + 3 * size + trial)
                data = [rng.randrange(10_000_000) for _ in range(size)]
                reference = sorted(data)
                names = list(METHODS)
                # Rotate the run order so each method goes first once.
                for name in names[trial:] + names[:trial]:
                    sort = METHODS[name]
                    start = perf_counter()
                    result = sort(data)
                    seconds = perf_counter() - start
                    assert result == reference
                    del result
                    samples[name].append(seconds)
                    writer.writerow([size, trial + 1, name, seconds])
                del data, reference
            for name in METHODS:
                times[name].append(median(samples[name]))
            output.flush()
            print(size, {name: round(times[name][-1], 4) for name in METHODS}, flush=True)
    return times


def plot(times):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, axis = plt.subplots(figsize=(7.5, 4.6), layout="constrained")
    styles = {"Serial": ("o", "deepskyblue"), "4 workers": ("s", "hotpink"), "8 workers": ("^", "navy")}
    for name, values in times.items():
        marker, color = styles[name]
        axis.loglog(SIZES, values, marker=marker, color=color, linewidth=2, label=name)
    axis.set(xlabel="Input size (integers)", ylabel="Median wall-clock time (seconds)",
             title="Merge sort on an 8-core Apple M3")
    axis.grid(which="major", alpha=0.25)
    axis.legend()
    fig.savefig(HERE / "serial_vs_parallel_merge_sort.png", dpi=160)
    plt.close(fig)


if __name__ == "__main__":
    plot(benchmark())
