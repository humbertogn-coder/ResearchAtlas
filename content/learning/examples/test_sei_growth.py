import math
import unittest

from sei_growth import compare_growth_laws, decay_constant_per_nm, fit_through_origin, tunneling_factor


class SeiGrowthTests(unittest.TestCase):
    def test_decay_constant_for_a_3_ev_barrier(self):
        # sqrt(2 m_e * 3 eV) / hbar = 8.87 nm^-1
        self.assertAlmostEqual(decay_constant_per_nm(3.0), 8.87, places=2)

    def test_decay_constant_scales_with_square_root_of_barrier(self):
        self.assertAlmostEqual(decay_constant_per_nm(4.0) / decay_constant_per_nm(1.0), 2.0, places=12)

    def test_tunneling_falls_exponentially_with_thickness(self):
        one, two = tunneling_factor(1.0, 3.0), tunneling_factor(2.0, 3.0)
        self.assertAlmostEqual(two, one ** 2, delta=1e-20)
        self.assertEqual(tunneling_factor(0.0, 3.0), 1.0)

    def test_exact_square_root_data_are_fitted_exactly(self):
        hours = [1, 4, 9, 16]
        fits = compare_growth_laws(hours, [2 * math.sqrt(t) for t in hours])
        self.assertAlmostEqual(fits["sqrt"][0], 2.0, places=12)
        self.assertAlmostEqual(fits["sqrt"][1], 0.0, places=12)
        self.assertGreater(fits["linear"][1], 0.1)

    def test_invalid_inputs_are_rejected(self):
        for call in (lambda: decay_constant_per_nm(0), lambda: tunneling_factor(-1, 3), lambda: fit_through_origin([1], [1])):
            with self.assertRaises(ValueError):
                call()


if __name__ == "__main__":
    unittest.main()
