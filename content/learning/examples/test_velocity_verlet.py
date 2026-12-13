import math
import unittest

from velocity_verlet import max_relative_energy_error, velocity_verlet


class VelocityVerletTests(unittest.TestCase):
    def test_position_after_one_period(self):
        dt = 0.001
        steps = int(round(2 * math.pi / dt))
        x, v = velocity_verlet(1.0, 0.0, dt, steps)[-1]
        self.assertAlmostEqual(x, math.cos(steps * dt), places=5)
        self.assertAlmostEqual(v, -math.sin(steps * dt), places=5)

    def test_energy_error_scales_with_dt_squared(self):
        ratio = max_relative_energy_error(0.2) / max_relative_energy_error(0.1)
        self.assertAlmostEqual(ratio, 4.0, delta=0.1)

    def test_energy_error_stays_bounded_below_the_stability_limit(self):
        self.assertLess(max_relative_energy_error(0.1, periods=20), 3e-3)
        self.assertLess(max_relative_energy_error(0.1, periods=200), 3e-3)

    def test_integration_is_unstable_above_omega_dt_of_two(self):
        self.assertGreater(max_relative_energy_error(2.1), 1e6)

    def test_time_reversibility(self):
        forward = velocity_verlet(1.0, 0.0, 0.05, 400)[-1]
        back = velocity_verlet(forward[0], -forward[1], 0.05, 400)[-1]
        self.assertAlmostEqual(back[0], 1.0, places=10)
        self.assertAlmostEqual(back[1], 0.0, places=10)


if __name__ == "__main__":
    unittest.main()
