import unittest

from diffusion_1d import evolve, stability_number, step, variance


def spike(n=201):
    profile = [0.0] * n
    profile[n // 2] = 1.0
    return profile


class DiffusionTests(unittest.TestCase):
    def test_total_amount_is_conserved(self):
        self.assertAlmostEqual(sum(evolve(spike(), 1.0, 0.25, 1.0, 400)), 1.0, places=12)

    def test_variance_grows_as_two_d_t(self):
        for steps in (100, 400):
            profile = evolve(spike(), 1.0, 0.25, 1.0, steps)
            self.assertAlmostEqual(variance(profile, 1.0), 2 * 1.0 * steps * 0.25, places=6)

    def test_a_uniform_profile_does_not_change(self):
        self.assertEqual(step([2.0] * 10, 0.4), [2.0] * 10)

    def test_scheme_is_unstable_above_one_half(self):
        self.assertAlmostEqual(stability_number(1.0, 0.6, 1.0), 0.6)
        unstable = evolve(spike(41), 1.0, 0.6, 1.0, 200)
        self.assertGreater(max(abs(c) for c in unstable), 1e6)
        stable = evolve(spike(41), 1.0, 0.5, 1.0, 200)
        self.assertLessEqual(max(abs(c) for c in stable), 1.0)

    def test_invalid_inputs_are_rejected(self):
        with self.assertRaises(ValueError):
            stability_number(0.0, 1.0, 1.0)
        with self.assertRaises(ValueError):
            step([1.0, 2.0], 0.1)


if __name__ == "__main__":
    unittest.main()
