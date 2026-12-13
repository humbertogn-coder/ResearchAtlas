import unittest
from pathlib import Path

from summarize_log import parse_log, summarize

SAMPLE = Path(__file__).with_name("sample_run.log").read_text(encoding="utf-8")


class SummarizeLogTests(unittest.TestCase):
    def test_only_step_lines_are_parsed(self):
        self.assertEqual(len(parse_log(SAMPLE)), 5)

    def test_summary_of_the_sample_log(self):
        summary = summarize(parse_log(SAMPLE))
        self.assertEqual(summary["first_step"], 0)
        self.assertEqual(summary["last_step"], 40)
        self.assertAlmostEqual(summary["last_energy"], -43.5540)
        self.assertAlmostEqual(summary["lowest_energy"], -43.5540)
        self.assertAlmostEqual(summary["last_change"], -0.0028, places=10)

    def test_scientific_notation_is_accepted(self):
        self.assertEqual(parse_log("step 3 energy -1.5e-3"), [(3, -0.0015)])

    def test_empty_log_is_an_error(self):
        with self.assertRaises(ValueError):
            summarize(parse_log("no data here"))


if __name__ == "__main__":
    unittest.main()
