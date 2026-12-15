import unittest

from electrolyte_reduction import (
    electrons_gained,
    first_transfer_frame,
    lithium_reference,
    reduced_at,
    reduction_potential_vs_li,
    synthetic_charge_trace,
)


class ElectrolyteReductionTests(unittest.TestCase):
    def test_lithium_reference_with_default_convention(self):
        self.assertAlmostEqual(lithium_reference(), 1.40, places=12)

    def test_potential_on_the_lithium_scale(self):
        self.assertAlmostEqual(reduction_potential_vs_li(-2.40), 1.00, places=12)
        self.assertAlmostEqual(reduction_potential_vs_li(-4.80, electrons=2), 1.00, places=12)

    def test_more_negative_free_energy_means_easier_reduction(self):
        self.assertGreater(reduction_potential_vs_li(-3.0), reduction_potential_vs_li(-2.0))

    def test_reduced_species_are_listed_highest_first(self):
        potentials = {"a": 0.6, "b": 1.6, "c": 1.1}
        self.assertEqual(reduced_at(potentials, 1.0), ["b", "c"])
        self.assertEqual(reduced_at(potentials, 0.0), ["b", "c", "a"])
        self.assertEqual(reduced_at(potentials, 2.0), [])

    def test_electron_counting_on_the_synthetic_trace(self):
        trace = synthetic_charge_trace()
        frame = first_transfer_frame(trace)
        self.assertTrue(55 <= frame <= 65)
        self.assertAlmostEqual(electrons_gained(trace), 2.0, delta=0.05)
        self.assertIsNone(first_transfer_frame([0.0, -0.1, -0.2]))

    def test_invalid_inputs_are_rejected(self):
        for call in (lambda: reduction_potential_vs_li(-2, electrons=0), lambda: electrons_gained([])):
            with self.assertRaises(ValueError):
                call()


if __name__ == "__main__":
    unittest.main()
