# Studio Exercise 9 – Parallel Programming

I went back to my merge sort from Exercise 2 to see how big a list had to get before it was worth splitting the work across processes. I used the same `alg2` for the serial version and for sorting each worker’s chunk. [Original merge sort](../2_datastructures/exercise2_alganalysis.ipynb)

## How did I split up the list?

I gave each worker one chunk. If the list didn’t divide evenly, some workers got one extra item. Once the workers finished sorting, the parent process merged neighboring chunks two at a time until I had one sorted list. I used the same merge logic as `alg2`, including taking the item on the right when two values tie.

If I started two new processes every time `alg2` split a list, sorting a million items would take about two million process launches. By the last split, I’d be starting a process just to handle one item. With a fixed pool, each worker gets its chunk once and sends back one sorted list.

## How did I check the sort?

I compared the output with both `alg2` and Python’s `sorted()`. I tried an empty list, one item, duplicates, an odd number of items, and lists in forward and reverse order. I also split 100,001 random integers, including negative values, across three workers to check that the uneven split didn’t drop anything. All the tests passed.

## How fast was it?

I tested four and eight workers on an 8-core Apple M3 with 16 GiB of memory and Python 3.13.5. For each size, I ran three trials and took the median. Within each trial, all three versions got the same seeded random list, and I rotated which one went first.

I started `perf_counter()` after generating the list and stopped it before checking the answer. That way the parallel time includes everything it takes to get a sorted list back, from starting the pool and sending out chunks to closing the pool and merging the results. [Individual timings](timings.csv)

| Integers | Serial (s) | 4 workers (s) | 8 workers (s) | 8-worker speedup |
| ---: | ---: | ---: | ---: | ---: |
| 4,096 | 0.0029 | 0.0450 | 0.0611 | 0.05× |
| 16,384 | 0.0129 | 0.0619 | 0.1079 | 0.12× |
| 65,536 | 0.0559 | 0.0641 | 0.1034 | 0.54× |
| 262,144 | 0.2403 | 0.1255 | 0.1632 | 1.47× |
| 1,048,576 | 1.1262 | 0.4382 | 0.4037 | 2.79× |
| 4,194,304 | 4.9420 | 1.7915 | 1.5833 | 3.12× |

<img src="serial_vs_parallel_merge_sort.png" alt="Log-log plot of median sorting times for serial merge sort and pools of four and eight workers" width="800">

*Deep sky blue circles show the serial sort, hot pink squares show four workers, and navy blue triangles show eight workers.*

### When did the extra workers start to help?

At 65,536 integers, serial was still the fastest. By 262,144, both pools were faster, so the crossover was somewhere between those two sizes. Starting workers and moving data around takes time on every run. With a short list, there just isn’t enough sorting to make up for it.

The biggest difference was at 4,194,304 integers. Serial took **4.942 seconds** and eight workers took **1.583 seconds**. That’s a **3.12× speedup**, or **32% of the serial time**, which clears both the 70% target and the below-50% extra credit target on this machine.

### Why didn’t eight workers give me an 8× speedup?

The workers can sort their chunks at the same time, but the parent still has to split the input, send the chunks back and forth using pickle, and merge the results. Even the very last merge goes through all four million items on one core.

Using my best speedup in Amdahl’s law gives `(1 − 1/3.12) / (1 − 1/8) ≈ 0.777`. That puts the effective parallel share at about **78%**. The remaining **22%** accounts for serial work and overhead together. I timed the whole sort, so I can’t tell exactly how much of that time went to pickling versus merging.

### What would I do on a 100-node cluster?

With terabytes of records, I’d use MPI so different machines could share the work. Each node could sort batches small enough to fit in memory and save them to disk. Then the nodes could exchange records by key range, so each node merges and writes its own part of the sorted output. Sending everything back to one parent, like I did here, would run into the same memory limit again.

## Run locally

From this folder, run the tests and benchmark. Matplotlib is only needed for the plot.

```sh
python3 -m unittest -v
python3 -m pip install matplotlib
python3 benchmark.py
```
