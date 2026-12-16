import unittest

from oer_downhill import LEVELS, limiting_potential, steps_at


class OerDownhillTests(unittest.TestCase):
    def test_steps_add_up_to_4_92_ev_at_zero_potential(self):
        self.assertAlmostEqual(sum(dg for _, dg in steps_at(LEVELS, 0.0)), 4.92, places=12)

    def test_potential_lowers_every_step_equally(self):
        at0 = [dg for _, dg in steps_at(LEVELS, 0.0)]
        at1 = [dg for _, dg in steps_at(LEVELS, 1.0)]
        self.assertTrue(all(abs(a - b - 1.0) < 1e-12 for a, b in zip(at0, at1)))

    def test_limiting_potential_of_oxide_a(self):
        self.assertAlmostEqual(limiting_potential(LEVELS), 1.70, places=12)
        self.assertTrue(all(dg <= 1e-12 for _, dg in steps_at(LEVELS, 1.70)))

    def test_ideal_catalyst_needs_no_overpotential(self):
        ideal = {"a": 0.0, "b": 1.23, "c": 2.46, "d": 3.69, "e": 4.92}
        self.assertAlmostEqual(limiting_potential(ideal), 1.23, places=12)


if __name__ == "__main__":
    unittest.main()
