import math
import unittest

from coordination_number import coordination_number, first_minimum, solvation_label, synthetic_rdf


class CoordinationNumberTests(unittest.TestCase):
    def test_ideal_gas_gives_density_times_sphere_volume(self):
        r = [i * 0.001 for i in range(3001)]
        g = [1.0] * len(r)
        expected = 0.05 * 4 / 3 * math.pi * 3.0 ** 3
        self.assertAlmostEqual(coordination_number(r, g, 0.05, 3.0), expected, delta=1e-4)

    def test_cutoff_is_found_after_the_first_peak(self):
        r, g = synthetic_rdf()
        cutoff = first_minimum(r, g)
        self.assertGreater(cutoff, 2.0)
        self.assertLess(cutoff, 3.0)

    def test_first_shell_count_is_in_a_physical_range(self):
        r, g = synthetic_rdf()
        n = coordination_number(r, g, 0.024, first_minimum(r, g))
        self.assertGreater(n, 3.0)
        self.assertLess(n, 7.0)

    def test_labels(self):
        self.assertTrue(solvation_label(0, 0).startswith("SSIP"))
        self.assertTrue(solvation_label(1, 1).startswith("CIP"))
        self.assertTrue(solvation_label(1, 2).startswith("AGG"))

    def test_invalid_inputs_are_rejected(self):
        for call in (lambda: coordination_number([0, 1], [1, 1], 0, 1), lambda: solvation_label(-1, 0), lambda: first_minimum([0, 1], [0, 1])):
            with self.assertRaises(ValueError):
                call()


if __name__ == "__main__":
    unittest.main()
