import random
import unittest

from msd_diffusion import diffusion_coefficient, mean_squared_displacement, random_walk


class MsdTests(unittest.TestCase):
    def test_straight_line_motion_is_ballistic(self):
        line = [(float(i), 0.0, 0.0) for i in range(11)]
        self.assertEqual(mean_squared_displacement([line], 1), 1.0)
        self.assertEqual(mean_squared_displacement([line], 5), 25.0)

    def test_random_walk_recovers_the_known_diffusion_coefficient(self):
        rng = random.Random(11)
        walkers = [random_walk(2000, 1.0, rng) for _ in range(60)]
        for lag in (20, 100):
            d = diffusion_coefficient(mean_squared_displacement(walkers, lag), float(lag))
            self.assertAlmostEqual(d, 1.0 / 6.0, delta=0.012)

    def test_msd_of_a_random_walk_grows_linearly(self):
        rng = random.Random(3)
        walkers = [random_walk(1500, 1.0, rng) for _ in range(60)]
        ratio = mean_squared_displacement(walkers, 100) / mean_squared_displacement(walkers, 25)
        self.assertAlmostEqual(ratio, 4.0, delta=0.35)

    def test_invalid_inputs_are_rejected(self):
        with self.assertRaises(ValueError):
            mean_squared_displacement([[(0.0, 0.0, 0.0)]], 1)
        with self.assertRaises(ValueError):
            mean_squared_displacement([[(0.0, 0.0, 0.0)] * 3], 0)
        with self.assertRaises(ValueError):
            diffusion_coefficient(1.0, 0.0)


if __name__ == "__main__":
    unittest.main()
