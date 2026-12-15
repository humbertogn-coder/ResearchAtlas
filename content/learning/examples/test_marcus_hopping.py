import unittest

from marcus_hopping import activation_energy, hopping_diffusion, marcus_rate, mobility_cm2


class MarcusTests(unittest.TestCase):
    def test_self_exchange_barrier_is_a_quarter_of_lambda(self):
        self.assertAlmostEqual(activation_energy(0.4, 0.0), 0.1, places=12)

    def test_barrier_vanishes_at_minus_lambda(self):
        self.assertEqual(activation_energy(0.4, -0.4), 0.0)

    def test_rate_peaks_at_minus_lambda_and_falls_in_the_inverted_region(self):
        normal = marcus_rate(0.01, 0.4, -0.2)
        best = marcus_rate(0.01, 0.4, -0.4)
        inverted = marcus_rate(0.01, 0.4, -0.6)
        self.assertGreater(best, normal)
        self.assertGreater(best, inverted)
        self.assertAlmostEqual(normal, inverted, delta=normal * 1e-9)

    def test_rate_scales_with_coupling_squared(self):
        self.assertAlmostEqual(marcus_rate(0.02, 0.4, 0.0) / marcus_rate(0.01, 0.4, 0.0), 4.0, places=9)

    def test_reference_rate_and_transport(self):
        k = marcus_rate(0.01, 0.4, 0.0)
        self.assertAlmostEqual(k / 1e10, 5.42, delta=0.02)
        d = hopping_diffusion(1e10, 1.0)
        self.assertAlmostEqual(d, 1e-8, places=20)
        self.assertAlmostEqual(mobility_cm2(d), 1e-8 / (8.617333262e-5 * 298.15) * 1e4, places=12)

    def test_invalid_inputs_are_rejected(self):
        for call in (lambda: activation_energy(0, 0), lambda: marcus_rate(0.01, 0.4, 0, 0), lambda: hopping_diffusion(1, 1, 4)):
            with self.assertRaises(ValueError):
                call()


if __name__ == "__main__":
    unittest.main()
