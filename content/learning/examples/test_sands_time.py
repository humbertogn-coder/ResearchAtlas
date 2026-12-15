import math
import unittest

from sands_time import capacity_mah_cm2, diffusion_length_um, limiting_current, sands_time


class SandsTimeTests(unittest.TestCase):
    def test_reference_value(self):
        # pi * 3e-10 * (1000 * F)^2 / (4 * (100 * 0.65)^2) = 519 s
        self.assertAlmostEqual(sands_time(1.0, 3e-10, 10.0, 0.35), 519.0, delta=1.0)

    def test_inverse_square_dependence_on_current(self):
        ratio = sands_time(1.0, 3e-10, 1.0, 0.35) / sands_time(1.0, 3e-10, 10.0, 0.35)
        self.assertAlmostEqual(ratio, 100.0, places=9)

    def test_capacity_before_sands_time_falls_as_one_over_current(self):
        q1 = capacity_mah_cm2(5.0, sands_time(1.0, 3e-10, 5.0, 0.35))
        q2 = capacity_mah_cm2(10.0, sands_time(1.0, 3e-10, 10.0, 0.35))
        self.assertAlmostEqual(q1 / q2, 2.0, places=9)

    def test_higher_transference_delays_depletion(self):
        self.assertGreater(sands_time(1.0, 3e-10, 10.0, 0.7), sands_time(1.0, 3e-10, 10.0, 0.35))

    def test_limiting_current_and_diffusion_length(self):
        self.assertAlmostEqual(limiting_current(1.0, 3e-10, 1000.0, 0.35), 8.906, places=3)
        self.assertAlmostEqual(diffusion_length_um(1e-10, 100.0), 100.0, places=9)
        self.assertAlmostEqual(limiting_current(1.0, 3e-10, 500.0, 0.35), 2 * limiting_current(1.0, 3e-10, 1000.0, 0.35))

    def test_invalid_inputs_are_rejected(self):
        for call in (lambda: sands_time(0, 3e-10, 1, 0.3), lambda: sands_time(1, 3e-10, 1, 1.0), lambda: limiting_current(1, 3e-10, 0, 0.3)):
            with self.assertRaises(ValueError):
                call()
        self.assertTrue(math.isfinite(sands_time(1, 3e-10, 1e3, 0.0)))


if __name__ == "__main__":
    unittest.main()
