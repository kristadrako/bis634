"""Serial and process-based merge sort for Studio Exercise 9."""

from multiprocessing import get_context


# Copied from Exercise 2.
def alg2(data):
    if len(data) <= 1:
        return data
    else:
        split = len(data) // 2
        left = iter(alg2(data[:split]))
        right = iter(alg2(data[split:]))
        result = []
        left_top = next(left)
        right_top = next(right)
        while True:
            if left_top < right_top:
                result.append(left_top)
                try:
                    left_top = next(left)
                except StopIteration:
                    return result + [right_top] + list(right)
            else:
                result.append(right_top)
                try:
                    right_top = next(right)
                except StopIteration:
                    return result + [left_top] + list(left)


def merge_runs(left_run, right_run):
    """Merge two nonempty sorted runs using the baseline comparison rule."""
    left = iter(left_run)
    right = iter(right_run)
    result = []
    left_top = next(left)
    right_top = next(right)
    while True:
        if left_top < right_top:
            result.append(left_top)
            try:
                left_top = next(left)
            except StopIteration:
                return result + [right_top] + list(right)
        else:
            result.append(right_top)
            try:
                right_top = next(right)
            except StopIteration:
                return result + [left_top] + list(left)


def parallel_alg2(data, num_workers=4):
    """Sort contiguous chunks with alg2, then merge adjacent runs in pairs."""
    if num_workers < 1:
        raise ValueError("num_workers must be positive")
    if num_workers == 1 or len(data) <= 1:
        return alg2(data)

    workers = min(len(data), num_workers)
    chunks = [data[i * len(data) // workers:(i + 1) * len(data) // workers]
              for i in range(workers)]
    with get_context("spawn").Pool(workers) as pool:
        runs = pool.map(alg2, chunks, chunksize=1)

    while len(runs) > 1:
        merged = [merge_runs(left, right) for left, right in zip(runs[::2], runs[1::2])]
        if len(runs) % 2:
            merged.append(runs[-1])
        runs = merged
    return runs[0]
