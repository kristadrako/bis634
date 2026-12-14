# Studio Exercise 9 – Parallel Programming

Used Python’s multiprocessing module to parallelize [Exercise 2’s merge sort](../2_datastructures/exercise2_alganalysis.ipynb). On 4,194,304 integers, eight workers finished in **1.583 seconds** versus **4.942 seconds** for serial `alg2`, a **3.12× speedup**.

## How was the work divided?

Split the list into one contiguous chunk per worker, with chunk lengths differing by at most one. Each worker ran the original `alg2` on its chunk. The parent process merged adjacent sorted runs in pairs until one remained. The merge helper uses the same comparison and tie rule as `alg2`.

Spawning two processes at every split would create about two million process launches for a million elements. A fixed pool limits startup, context switching, and data transfers. Each worker receives one chunk and sends back one sorted run.

## Correctness checks

Compared the parallel result with both serial `alg2` and Python’s `sorted()` on empty, single-element, duplicate, odd-length, sorted, reverse-sorted, and randomized lists. The largest test used 100,001 integers, including negative values, split among three workers to check uneven chunks. All checks passed.

## Benchmark results

Tested four and eight workers on an 8-core Apple M3 with 16 GiB of memory and Python 3.13.5. Each entry is the median of three wall-clock measurements using `perf_counter()`. All methods sorted the same seeded input in each trial, with the run order rotated. Parallel times include splitting, pool startup and shutdown, transfers, and merging. Input generation and correctness checks happened outside the timer. [Individual timings](timings.csv)

| Integers | Serial (s) | 4 workers (s) | 8 workers (s) | 8-worker speedup |
| ---: | ---: | ---: | ---: | ---: |
| 4,096 | 0.0029 | 0.0450 | 0.0611 | 0.05× |
| 16,384 | 0.0129 | 0.0619 | 0.1079 | 0.12× |
| 65,536 | 0.0559 | 0.0641 | 0.1034 | 0.54× |
| 262,144 | 0.2403 | 0.1255 | 0.1632 | 1.47× |
| 1,048,576 | 1.1262 | 0.4382 | 0.4037 | 2.79× |
| 4,194,304 | 4.9420 | 1.7915 | 1.5833 | 3.12× |

<img src="merge_sort_scaling.png" alt="Log-log plot of median sorting times for serial merge sort and pools of four and eight workers" width="800">

### When did parallel sorting become faster?

Both pools were slower than serial at 65,536 integers and faster at 262,144, placing the observed crossover between those sizes. For small inputs, it took longer to start the workers and transfer the lists than to sort the data directly. At the largest size, eight workers used **32.0% of serial time**, meeting both the 70% full-credit and below-50% extra-credit thresholds on this machine.

### What limited the speedup?

Using Amdahl’s law with eight workers and the best observed speedup, the effective parallel fraction was `(1 − 1/3.12) / (1 − 1/8) ≈ 0.777`. The remaining **22.3%** includes overhead. The parent slices the list, sends and receives pickled chunks, and performs every merge after the workers finish. The last merge alone processes all elements on one core. The timing estimates the combined effect of these costs.

### How would this change on a 100-node cluster?

I would use MPI to distribute the records across nodes. Each rank could sort batches that fit in local memory, write sorted runs to disk, and exchange key ranges so ranks could merge and write separate output partitions. Gathering every sorted chunk on one coordinator would recreate the memory and network bottleneck.

## Run locally

From this folder, run the tests and benchmark. The benchmark uses Matplotlib for the figure and writes the individual timings to CSV.

```sh
python3 -m unittest -v
python3 -m pip install matplotlib
python3 benchmark.py
```
