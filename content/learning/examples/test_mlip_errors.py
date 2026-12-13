import unittest

from mlip_errors import mean_absolute_error, per_atom, root_mean_squared_error


class MlipErrorTests(unittest.TestCase):
    def test_perfect_prediction_has_zero_error(self):
        self.assertEqual(mean_absolute_error([1.0, 2.0], [1.0, 2.0]), 0.0)
        self.assertEqual(root_mean_squared_error([1.0, 2.0], [1.0, 2.0]), 0.0)

    def test_known_values(self):
        self.assertAlmostEqual(mean_absolute_error([0.0, 0.0], [1.0, -3.0]), 2.0)
        self.assertAlmostEqual(root_mean_squared_error([0.0, 0.0], [1.0, -3.0]), 5.0**0.5)

    def test_rmse_is_never_smaller_than_mae(self):
        reference, predicted = [0.0, 0.0, 0.0, 0.0], [0.1, -0.1, 0.1, -2.0]
        self.assertGreaterEqual(root_mean_squared_error(reference, predicted), mean_absolute_error(reference, predicted))

    def test_synthetic_example_in_mev_per_atom(self):
        atoms = [64, 64, 96, 96, 128]
        reference = per_atom([-310.52, -309.87, -465.31, -464.02, -620.75], atoms)
        predicted = per_atom([-310.46, -309.95, -465.40, -463.90, -620.49], atoms)
        self.assertAlmostEqual(mean_absolute_error(reference, predicted) * 1000, 1.28, places=2)
        self.assertAlmostEqual(root_mean_squared_error(reference, predicted) * 1000, 1.34, places=2)

    def test_invalid_inputs_are_rejected(self):
        with self.assertRaises(ValueError):
            mean_absolute_error([], [])
        with self.assertRaises(ValueError):
            root_mean_squared_error([1.0], [1.0, 2.0])
        with self.assertRaises(ValueError):
            per_atom([1.0], [0])


if __name__ == "__main__":
    unittest.main()
