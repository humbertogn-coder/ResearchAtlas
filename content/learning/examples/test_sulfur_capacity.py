import unittest

from sulfur_capacity import SULFUR_MOLAR_MASS, electrons_per_sulfur, ladder, specific_capacity


class SulfurCapacityTests(unittest.TestCase):
    def test_full_reduction_to_li2s_gives_about_1672_mah_per_g(self):
        self.assertAlmostEqual(specific_capacity(2, SULFUR_MOLAR_MASS), 1672.0, delta=0.5)

    def test_electrons_per_sulfur(self):
        self.assertEqual(electrons_per_sulfur(8), 0.25)
        self.assertEqual(electrons_per_sulfur(4), 0.5)
        self.assertEqual(electrons_per_sulfur(1), 2.0)

    def test_li2s4_is_one_quarter_of_the_full_capacity(self):
        capacities = dict(ladder())
        self.assertAlmostEqual(capacities[4] / capacities[1], 0.25, places=12)

    def test_ladder_increases_as_chains_shorten(self):
        values = [c for _, c in ladder()]
        self.assertEqual(values, sorted(values))

    def test_invalid_inputs_are_rejected(self):
        for call in (lambda: electrons_per_sulfur(0), lambda: specific_capacity(-1, 32), lambda: specific_capacity(1, 0)):
            with self.assertRaises(ValueError):
                call()


if __name__ == "__main__":
    unittest.main()
