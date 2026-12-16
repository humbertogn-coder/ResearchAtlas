import math
import unittest

from bond_frequency import BONDS, reduced_mass, wavenumber


class BondFrequencyTests(unittest.TestCase):
    def test_oh_stretch_near_3700(self):
        self.assertAlmostEqual(wavenumber(*BONDS["O-H"]), 3700, delta=40)

    def test_isotope_ratio_is_sqrt_of_reduced_mass_ratio(self):
        ratio = wavenumber(*BONDS["O-H"]) / wavenumber(*BONDS["O-D"])
        expected = math.sqrt(reduced_mass(15.999, 2.014) / reduced_mass(15.999, 1.008))
        self.assertAlmostEqual(ratio, expected, places=12)

    def test_stiffer_bond_vibrates_faster(self):
        self.assertGreater(wavenumber(*BONDS["C=O"]), wavenumber(*BONDS["C-O"]))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            wavenumber(0, 1, 1)
        with self.assertRaises(ValueError):
            reduced_mass(-1, 1)


if __name__ == "__main__":
    unittest.main()
