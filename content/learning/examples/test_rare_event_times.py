import math
import unittest

from rare_event_times import K_B, human, mean_waiting_time


class RareEventTests(unittest.TestCase):
    def test_no_barrier_means_one_attempt(self):
        self.assertAlmostEqual(mean_waiting_time(0.0), 1e-13)

    def test_each_kt_multiplies_the_wait_by_e(self):
        kt = K_B * 300
        self.assertAlmostEqual(mean_waiting_time(2 * kt) / mean_waiting_time(kt), math.e, places=9)

    def test_half_an_ev_is_out_of_reach_of_aimd(self):
        self.assertGreater(mean_waiting_time(0.5), 1e-6)

    def test_human_units(self):
        self.assertEqual(human(2e-12), "2 ps")
        self.assertEqual(human(3.0), "3 s")

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            mean_waiting_time(-0.1)


if __name__ == "__main__":
    unittest.main()
