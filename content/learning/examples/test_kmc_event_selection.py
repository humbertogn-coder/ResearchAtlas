import math
import random
import unittest

from kmc_event_selection import kmc_step, select_event, time_increment


class SelectEventTests(unittest.TestCase):
    def test_worked_example(self):
        # R = 10, u = 0.35 -> target 3.5 -> cumulative sums 3, 4, 10 -> index 1
        self.assertEqual(select_event([3.0, 1.0, 6.0], 0.35), 1)

    def test_interval_boundaries(self):
        rates = [3.0, 1.0, 6.0]
        self.assertEqual(select_event(rates, 0.0), 0)
        self.assertEqual(select_event(rates, 0.2999), 0)
        self.assertEqual(select_event(rates, 0.3), 1)
        self.assertEqual(select_event(rates, 0.4), 2)
        self.assertEqual(select_event(rates, math.nextafter(1.0, 0.0)), 2)

    def test_zero_rate_events_are_never_selected(self):
        rates = [0.0, 2.0, 0.0, 2.0, 0.0]
        rng = random.Random(7)
        chosen = {select_event(rates, rng.random()) for _ in range(5000)}
        self.assertEqual(chosen, {1, 3})
        self.assertEqual(select_event(rates, 0.0), 1)

    def test_invalid_inputs_are_rejected(self):
        for rates, u in (([], 0.5), ([0.0, 0.0], 0.5), ([1.0, -1.0], 0.5), ([1.0], 1.0), ([1.0], -0.1)):
            with self.assertRaises(ValueError):
                select_event(rates, u)

    def test_selection_frequencies_match_probabilities(self):
        rates = [3.0, 1.0, 6.0]
        rng = random.Random(12345)
        n = 200_000
        counts = [0, 0, 0]
        for _ in range(n):
            counts[select_event(rates, rng.random())] += 1
        for count, rate in zip(counts, rates):
            p = rate / 10.0
            sigma = math.sqrt(p * (1 - p) / n)
            self.assertLess(abs(count / n - p), 5 * sigma)


class TimeIncrementTests(unittest.TestCase):
    def test_worked_example(self):
        self.assertAlmostEqual(time_increment(10.0, 0.5), math.log(2.0) / 10.0, places=15)

    def test_u_equal_to_one_gives_zero(self):
        self.assertEqual(time_increment(10.0, 1.0), 0.0)

    def test_invalid_inputs_are_rejected(self):
        for total, u in ((0.0, 0.5), (10.0, 0.0), (10.0, 1.5)):
            with self.assertRaises(ValueError):
                time_increment(total, u)

    def test_mean_time_step_is_one_over_total_rate(self):
        rates = [3.0, 1.0, 6.0]
        rng = random.Random(99)
        n = 200_000
        mean = sum(kmc_step(rates, rng)[1] for _ in range(n)) / n
        # Exponential distribution: standard error of the mean is (1/R) / sqrt(n)
        self.assertLess(abs(mean - 0.1), 5 * 0.1 / math.sqrt(n))


if __name__ == "__main__":
    unittest.main()
