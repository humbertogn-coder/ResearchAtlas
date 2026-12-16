import unittest

from hopping_barrier import barrier, relative_rate


class HoppingBarrierTests(unittest.TestCase):
    def test_self_exchange_barrier_is_lambda_over_four(self):
        self.assertAlmostEqual(barrier(0.8, 0.0), 0.2, places=12)

    def test_no_barrier_when_driving_force_equals_minus_lambda(self):
        self.assertEqual(barrier(0.6, -0.6), 0.0)
        self.assertEqual(relative_rate(0.6, -0.6), 1.0)

    def test_inverted_region(self):
        # Beyond -dG = lambda, more driving force makes the hop slower again.
        self.assertLess(relative_rate(0.6, -1.2), relative_rate(0.6, -0.6))
        self.assertAlmostEqual(barrier(0.6, -1.2), barrier(0.6, 0.0), places=12)

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            barrier(0.0, -0.1)


if __name__ == "__main__":
    unittest.main()
