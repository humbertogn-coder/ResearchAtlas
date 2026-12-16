import math
import random
import statistics
import unittest

from thermodynamic_integration import block_error, correlated_series, exact_mean_force, integrate


class ThermodynamicIntegrationTests(unittest.TestCase):
    def test_exact_forces_recover_the_barrier(self):
        xis = [2.0 + 0.05 * i for i in range(41)]
        profile, _ = integrate(xis, [exact_mean_force(x) for x in xis], [0.0] * len(xis))
        self.assertAlmostEqual(max(profile), 0.45, delta=0.002)
        self.assertAlmostEqual(profile[-1], 0.0, delta=1e-9)

    def test_errors_grow_along_the_path(self):
        _, sigma = integrate([0, 1, 2], [0, 0, 0], [0.1, 0.1, 0.1])
        self.assertLess(sigma[1], sigma[2])
        # weights 0.5, 1, 0.5 for the three windows of the first two intervals
        self.assertAlmostEqual(sigma[2], math.sqrt((0.25 + 1 + 0.25) * 0.01), places=12)

    def test_block_error_exceeds_naive_error_for_correlated_data(self):
        series = correlated_series(0.0, 1.0, 0.95, 5000, random.Random(1))
        naive = statistics.stdev(series) / math.sqrt(len(series))
        self.assertGreater(block_error(series), 2 * naive)

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            integrate([0], [0], [0])
        with self.assertRaises(ValueError):
            correlated_series(0, 1, 1.0, 10, random.Random(0))


if __name__ == "__main__":
    unittest.main()
