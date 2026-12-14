import random
import unittest

from parallel_sort import alg2, parallel_alg2


class SortTests(unittest.TestCase):
    def test_matches_both_references(self):
        rng = random.Random(634)
        for data in ([], [1], [2, 1], [3, 1, 3, 1, 3], [5, 2, 4, 1, 3],
                     list(range(20)), list(range(20, 0, -1)),
                     [rng.randrange(-100_000, 100_000) for _ in range(100_001)]):
            with self.subTest(size=len(data)):
                result = parallel_alg2(data, num_workers=3)
                self.assertEqual(result, alg2(data))
                self.assertEqual(result, sorted(data))

    def test_worker_count(self):
        self.assertEqual(parallel_alg2([2, 1], 1), [1, 2])
        with self.assertRaises(ValueError):
            parallel_alg2([2, 1], 0)


if __name__ == "__main__":
    unittest.main()
