import unittest

from shuttle_fade import capacity, electrons_per_sulfur, remaining_after


class ShuttleFadeTests(unittest.TestCase):
    def test_full_reduction_gives_1672_mah_per_g(self):
        self.assertAlmostEqual(capacity(1), 1672, delta=1)

    def test_long_chains_hold_a_quarter_at_li2s4(self):
        self.assertAlmostEqual(capacity(4) / capacity(1), 0.25, places=12)
        self.assertEqual(electrons_per_sulfur(8), 0.25)

    def test_fade_compounds(self):
        self.assertAlmostEqual(remaining_after(2, 0.1), 0.81, places=12)
        self.assertEqual(remaining_after(0, 0.5), 1.0)

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            electrons_per_sulfur(0)
        with self.assertRaises(ValueError):
            remaining_after(10, 1.0)


if __name__ == "__main__":
    unittest.main()
