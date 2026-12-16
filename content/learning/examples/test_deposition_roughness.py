import unittest

from deposition_roughness import grow, roughness


class DepositionTests(unittest.TestCase):
    def test_relaxed_growth_conserves_atoms(self):
        self.assertEqual(sum(grow(50, 500, "relaxed")), 500)

    def test_ballistic_growth_is_taller_and_rougher(self):
        relaxed = grow(100, 2000, "relaxed")
        ballistic = grow(100, 2000, "ballistic")
        self.assertGreater(sum(ballistic), sum(relaxed))  # voids make the deposit taller
        self.assertGreater(roughness(ballistic), 2 * roughness(relaxed))

    def test_flat_deposit_has_zero_roughness(self):
        self.assertEqual(roughness([3, 3, 3]), 0.0)

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            grow(10, 10, "fast")
        with self.assertRaises(ValueError):
            grow(2, 10, "relaxed")


if __name__ == "__main__":
    unittest.main()
