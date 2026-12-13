import math
import unittest

from arrhenius import BOLTZMANN_EV_PER_K, arrhenius_rate, barrier_from_two_rates


class ArrheniusTests(unittest.TestCase):
    def test_zero_barrier_returns_prefactor(self):
        self.assertEqual(arrhenius_rate(2.5e12, 0.0, 300.0), 2.5e12)

    def test_reference_value_at_300_k(self):
        # 0.5 eV / (kB * 300 K) = 19.3413..., exp(-19.3413) * 1e13 = 3.98e4 1/s
        rate = arrhenius_rate(1.0e13, 0.5, 300.0)
        self.assertAlmostEqual(rate / 3.9827e4, 1.0, places=3)

    def test_rate_increases_with_temperature(self):
        self.assertLess(arrhenius_rate(1e13, 0.5, 300.0), arrhenius_rate(1e13, 0.5, 350.0))

    def test_tenfold_change_needs_about_60_mev_at_300_k(self):
        delta = BOLTZMANN_EV_PER_K * 300.0 * math.log(10.0)
        self.assertAlmostEqual(delta, 0.0595, places=4)
        ratio = arrhenius_rate(1e13, 0.5, 300.0) / arrhenius_rate(1e13, 0.5 + delta, 300.0)
        self.assertAlmostEqual(ratio, 10.0, places=9)

    def test_barrier_is_recovered_from_two_rates(self):
        k1 = arrhenius_rate(1e13, 0.42, 300.0)
        k2 = arrhenius_rate(1e13, 0.42, 400.0)
        self.assertAlmostEqual(barrier_from_two_rates(k1, 300.0, k2, 400.0), 0.42, places=12)

    def test_invalid_inputs_are_rejected(self):
        for args in ((0.0, 0.5, 300.0), (1e13, -0.1, 300.0), (1e13, 0.5, 0.0)):
            with self.assertRaises(ValueError):
                arrhenius_rate(*args)


if __name__ == "__main__":
    unittest.main()
