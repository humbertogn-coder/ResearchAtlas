import math
import unittest

from nernst import nernst_potential, thermal_voltage


class NernstTests(unittest.TestCase):
    def test_thermal_voltage_at_room_temperature(self):
        self.assertAlmostEqual(thermal_voltage(298.15) * 1000, 25.69, places=2)

    def test_unit_quotient_gives_the_standard_potential(self):
        self.assertEqual(nernst_potential(0.34, 2, 1.0), 0.34)

    def test_slope_is_59_mv_per_decade_for_one_electron(self):
        shift = nernst_potential(0.0, 1, 10.0) - nernst_potential(0.0, 1, 1.0)
        self.assertAlmostEqual(shift * 1000, -59.16, places=2)

    def test_two_electrons_halve_the_slope(self):
        one = nernst_potential(0.0, 1, 10.0)
        two = nernst_potential(0.0, 2, 10.0)
        self.assertAlmostEqual(two, one / 2, places=12)

    def test_diluting_the_ion_lowers_the_deposition_potential(self):
        self.assertLess(nernst_potential(0.0, 1, 1 / 0.01), nernst_potential(0.0, 1, 1 / 1.0))

    def test_invalid_inputs_are_rejected(self):
        for call in (lambda: nernst_potential(0, 0, 1), lambda: nernst_potential(0, 1, 0), lambda: thermal_voltage(0)):
            with self.assertRaises(ValueError):
                call()
        self.assertTrue(math.isfinite(nernst_potential(0, 1, 1e-30)))


if __name__ == "__main__":
    unittest.main()
