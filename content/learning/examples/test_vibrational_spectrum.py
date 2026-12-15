import math
import unittest

from vibrational_spectrum import autocorrelation, nyquist_wavenumber, peaks, resolution, spectrum, synthetic_velocities


class VibrationalSpectrumTests(unittest.TestCase):
    def test_autocorrelation_starts_at_one(self):
        acf = autocorrelation([1.0, -1.0, 2.0, 0.5, -0.3], 3)
        self.assertAlmostEqual(acf[0], 1.0, places=12)

    def test_peaks_are_found_at_the_input_frequencies(self):
        v = synthetic_velocities(n_steps=2000)
        grid = [float(w) for w in range(0, 3001, 4)]
        found = peaks(grid, spectrum(autocorrelation(v, 500), 1.0, grid))
        self.assertEqual(len(found), 2)
        self.assertAlmostEqual(found[0], 800.0, delta=12)
        self.assertAlmostEqual(found[1], 1750.0, delta=12)

    def test_nyquist_and_resolution(self):
        self.assertAlmostEqual(nyquist_wavenumber(1.0), 16678.2, delta=0.1)
        self.assertAlmostEqual(resolution(1000, 1.0), 33.36, delta=0.01)
        self.assertAlmostEqual(nyquist_wavenumber(0.5), 2 * nyquist_wavenumber(1.0), places=6)

    def test_invalid_inputs_are_rejected(self):
        for call in (lambda: autocorrelation([1.0, 2.0], 2), lambda: autocorrelation([0.0, 0.0, 0.0], 1)):
            with self.assertRaises(ValueError):
                call()
        self.assertTrue(math.isfinite(resolution(1, 1.0)))


if __name__ == "__main__":
    unittest.main()
