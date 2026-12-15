import unittest

from oer_limiting_potential import (
    TOTAL_FREE_ENERGY,
    limiting_potential,
    overpotential,
    overpotential_with_scaling,
    step_free_energies,
)


class OerTests(unittest.TestCase):
    def test_steps_add_up_to_4_92_ev(self):
        self.assertAlmostEqual(sum(step_free_energies(0.9, 2.4, 4.1)), TOTAL_FREE_ENERGY, places=12)

    def test_ideal_catalyst_has_zero_overpotential(self):
        self.assertAlmostEqual(overpotential(1.23, 2.46, 3.69), 0.0, places=12)

    def test_limiting_step_is_identified(self):
        u_l, step = limiting_potential(0.9, 2.4, 4.1)
        self.assertEqual(step, 3)
        self.assertAlmostEqual(u_l, 1.7, places=12)

    def test_scaling_relation_sets_a_minimum_of_0_37_v(self):
        best = min(overpotential_with_scaling(x / 100) for x in range(100, 221))
        self.assertAlmostEqual(best, 0.37, places=12)
        self.assertAlmostEqual(overpotential_with_scaling(1.6), 0.37, places=12)


if __name__ == "__main__":
    unittest.main()
