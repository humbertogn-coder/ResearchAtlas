import math
import unittest

from md_loop_basics import period_fs, run


class MdLoopBasicsTests(unittest.TestCase):
    def test_oh_period_is_about_nine_fs(self):
        self.assertAlmostEqual(period_fs(3700), 9.0, delta=0.05)

    def test_small_step_conserves_energy(self):
        trace = run(0.25, 2000)
        self.assertLess(max(abs(e - 1) for e in trace), 0.01)

    def test_step_above_period_over_pi_is_unstable(self):
        dt = period_fs(3700) / math.pi * 1.05
        trace = run(dt, 400)
        self.assertGreater(max(trace), 10)

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            run(0, 10)


if __name__ == "__main__":
    unittest.main()
