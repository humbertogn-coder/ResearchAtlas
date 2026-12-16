import unittest

from solvation_shells import CONCENTRATED, DILUTE, classify, summarize


class SolvationShellTests(unittest.TestCase):
    def test_classification(self):
        self.assertEqual(classify([]), "SSIP")
        self.assertEqual(classify([1, 1]), "CIP")
        self.assertEqual(classify([1, 2]), "AGG")

    def test_dilute_is_mostly_solvent_separated(self):
        result = summarize(DILUTE)
        self.assertAlmostEqual(result["shares"]["SSIP"], 0.8)
        self.assertAlmostEqual(result["anions_per_shell"], 0.2)

    def test_concentrated_is_all_aggregates(self):
        result = summarize(CONCENTRATED)
        self.assertEqual(result["shares"]["AGG"], 1.0)
        self.assertAlmostEqual(result["anions_per_shell"], 2.6)

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            classify([0])
        with self.assertRaises(ValueError):
            summarize([])


if __name__ == "__main__":
    unittest.main()
