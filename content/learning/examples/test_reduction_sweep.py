import unittest

from reduction_sweep import SPECIES, sweep


class ReductionSweepTests(unittest.TestCase):
    def test_order_follows_decreasing_reduction_potential(self):
        names = [name for name, _ in sweep(SPECIES)]
        self.assertEqual(names, ["salt anion D", "additive C", "solvent B", "solvent A"])

    def test_each_species_is_reduced_at_or_just_below_its_potential(self):
        for name, at in sweep(SPECIES):
            self.assertLessEqual(at, SPECIES[name] + 1e-9)
            self.assertGreater(at, SPECIES[name] - 0.05 - 1e-9)

    def test_species_below_the_end_of_the_sweep_are_not_reduced(self):
        self.assertEqual(sweep({"stable": -0.5}), [])

    def test_invalid_sweep(self):
        with self.assertRaises(ValueError):
            sweep(SPECIES, step=0)


if __name__ == "__main__":
    unittest.main()
