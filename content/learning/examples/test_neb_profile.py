import unittest

from neb_profile import SYNTHETIC_PATH_EV, analyze_path


class NebProfileTests(unittest.TestCase):
    def test_synthetic_path(self):
        result = analyze_path(SYNTHETIC_PATH_EV)
        self.assertEqual(result["saddle_image"], 3)
        self.assertAlmostEqual(result["forward_barrier"], 0.375, places=9)
        self.assertAlmostEqual(result["reverse_barrier"], 0.285, places=9)
        self.assertAlmostEqual(result["reaction_energy"], 0.090, places=9)

    def test_barriers_and_reaction_energy_are_consistent(self):
        result = analyze_path(SYNTHETIC_PATH_EV)
        self.assertAlmostEqual(result["forward_barrier"] - result["reverse_barrier"], result["reaction_energy"], places=9)

    def test_a_downhill_path_has_no_barrier(self):
        with self.assertRaises(ValueError):
            analyze_path([0.0, -0.1, -0.2])

    def test_a_path_needs_an_interior_image(self):
        with self.assertRaises(ValueError):
            analyze_path([0.0, 0.1])


if __name__ == "__main__":
    unittest.main()
