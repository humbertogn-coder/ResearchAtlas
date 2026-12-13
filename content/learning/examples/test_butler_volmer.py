import unittest

from butler_volmer import butler_volmer, linear_approximation, tafel_slope_mv_per_decade


class ButlerVolmerTests(unittest.TestCase):
    def test_no_net_current_at_equilibrium(self):
        self.assertEqual(butler_volmer(10.0, 0.0), 0.0)

    def test_symmetric_coefficient_gives_an_odd_function(self):
        self.assertAlmostEqual(butler_volmer(10.0, 0.05), -butler_volmer(10.0, -0.05), places=10)

    def test_linear_regime_below_a_few_millivolts(self):
        exact, linear = butler_volmer(10.0, 0.002), linear_approximation(10.0, 0.002)
        self.assertAlmostEqual(exact / linear, 1.0, places=3)

    def test_linear_estimate_fails_at_large_overpotential(self):
        self.assertGreater(butler_volmer(10.0, 0.2) / linear_approximation(10.0, 0.2), 5.0)

    def test_tafel_slope(self):
        self.assertAlmostEqual(tafel_slope_mv_per_decade(0.5), 118.3, places=1)
        j1, j2 = butler_volmer(10.0, 0.25), butler_volmer(10.0, 0.25 + 0.1183)
        self.assertAlmostEqual(j2 / j1, 10.0, delta=0.05)

    def test_invalid_inputs_are_rejected(self):
        for call in (lambda: butler_volmer(0, 0.1), lambda: butler_volmer(1, 0.1, 1.0), lambda: tafel_slope_mv_per_decade(0)):
            with self.assertRaises(ValueError):
                call()


if __name__ == "__main__":
    unittest.main()
