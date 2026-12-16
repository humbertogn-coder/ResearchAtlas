import unittest

from sei_toy_model import crossing_probability, grow_layer


class SeiToyModelTests(unittest.TestCase):
    def test_a_bare_metal_lets_every_electron_through(self):
        self.assertEqual(crossing_probability(0.0, 1.0), 1.0)

    def test_each_decay_length_divides_the_chance_by_e(self):
        self.assertAlmostEqual(crossing_probability(2.0, 1.0) / crossing_probability(1.0, 1.0), 1 / 2.718281828459045, places=9)

    def test_growth_slows_down(self):
        history = grow_layer(400)
        early = history[99] - history[0]
        late = history[399] - history[299]
        self.assertGreater(early, 5 * late)

    def test_a_leak_keeps_the_layer_growing(self):
        tight = grow_layer(400, leak=0.0)
        leaky = grow_layer(400, leak=0.01)
        self.assertGreater(leaky[-1] - leaky[199], tight[-1] - tight[199])

    def test_same_seed_same_history(self):
        self.assertEqual(grow_layer(50, seed=3), grow_layer(50, seed=3))

    def test_invalid_inputs_are_rejected(self):
        with self.assertRaises(ValueError):
            crossing_probability(-1.0, 1.0)
        with self.assertRaises(ValueError):
            crossing_probability(1.0, 0.0)


if __name__ == "__main__":
    unittest.main()
