import unittest

from simulation_budget import reachable_ps, steps_needed, wall_hours


class BudgetTests(unittest.TestCase):
    def test_steps_for_ten_picoseconds_at_one_femtosecond(self):
        self.assertEqual(steps_needed(10.0, 1.0), 10_000)
        self.assertEqual(steps_needed(10.0, 0.5), 20_000)

    def test_wall_time(self):
        self.assertAlmostEqual(wall_hours(10.0, 1.0, 30.0), 83.3333, places=3)

    def test_reachable_time_is_the_inverse_of_wall_time(self):
        ps = reachable_ps(48.0, 1.0, 30.0)
        self.assertAlmostEqual(ps, 5.76, places=9)
        self.assertAlmostEqual(wall_hours(ps, 1.0, 30.0), 48.0, places=6)

    def test_cheaper_forces_reach_proportionally_longer_times(self):
        self.assertAlmostEqual(reachable_ps(48.0, 1.0, 0.05) / reachable_ps(48.0, 1.0, 30.0), 600.0, places=6)

    def test_invalid_inputs_are_rejected(self):
        for call in (lambda: steps_needed(0, 1), lambda: wall_hours(1, 1, 0), lambda: reachable_ps(-1, 1, 1)):
            with self.assertRaises(ValueError):
                call()


if __name__ == "__main__":
    unittest.main()
