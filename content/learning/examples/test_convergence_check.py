import unittest

from convergence_check import SYNTHETIC_CUTOFF_SCAN, first_converged


class ConvergenceTests(unittest.TestCase):
    def test_synthetic_scan_at_5_mev(self):
        self.assertEqual(first_converged(SYNTHETIC_CUTOFF_SCAN, 2, 0.005), 400.0)

    def test_synthetic_scan_at_1_mev(self):
        self.assertEqual(first_converged(SYNTHETIC_CUTOFF_SCAN, 2, 0.001), 500.0)

    def test_order_of_input_does_not_matter(self):
        shuffled = list(reversed(SYNTHETIC_CUTOFF_SCAN))
        self.assertEqual(first_converged(shuffled, 2, 0.001), 500.0)

    def test_a_late_excursion_resets_convergence(self):
        scan = [(1.0, -1.0000), (2.0, -1.0001), (3.0, -1.0500), (4.0, -1.0001), (5.0, -1.0000)]
        self.assertEqual(first_converged(scan, 1, 0.001), 4.0)

    def test_returns_none_when_nothing_is_converged(self):
        self.assertIsNone(first_converged([(1.0, -1.0), (2.0, -2.0)], 1, 0.001))

    def test_invalid_inputs_are_rejected(self):
        with self.assertRaises(ValueError):
            first_converged([(1.0, -1.0)], 1, 0.001)
        with self.assertRaises(ValueError):
            first_converged(SYNTHETIC_CUTOFF_SCAN, 0, 0.001)


if __name__ == "__main__":
    unittest.main()
