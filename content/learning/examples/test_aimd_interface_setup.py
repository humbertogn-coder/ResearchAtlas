import math
import unittest

from aimd_interface_setup import electrolyte_counts, equilibrated_from, incar_nvt, relative_cost, slab_atoms


class AimdInterfaceSetupTests(unittest.TestCase):
    def test_counts_scale_with_volume(self):
        small = electrolyte_counts(100.0, 10.0, 1.0, (90.0, 16), (187.0, 9), 0.1)
        large = electrolyte_counts(100.0, 20.0, 1.0, (90.0, 16), (187.0, 9), 0.1)
        self.assertAlmostEqual(large["solvent"] / small["solvent"], 2.0, delta=0.2)

    def test_pure_water_box(self):
        # 1 nm^3 of water at 1 g/cm^3 holds about 33 molecules.
        water = electrolyte_counts(100.0, 10.0, 1.0, (18.015, 3), (1.0, 1), 0.0)
        self.assertEqual(water["solvent"], 33)
        self.assertEqual(water["salt"], 0)

    def test_slab_and_cost(self):
        self.assertEqual(slab_atoms(100.0, 4, 10.0), 40)
        self.assertEqual(relative_cost(400, 200), 8.0)

    def test_incar_contains_the_thermostat_and_steps(self):
        text = incar_nvt(330, 1000, timestep_fs=0.5, spin=True)
        self.assertIn("MDALGO = 2", text)
        self.assertIn("NSW = 1000", text)
        self.assertIn("POTIM = 0.5", text)
        self.assertIn("ISPIN = 2", text)

    def test_equilibration_detection(self):
        series = [300 + 100 * math.exp(-t / 100) for t in range(2000)]
        start = equilibrated_from(series, block=100, tolerance=2.0)
        self.assertTrue(300 <= start <= 500)

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            slab_atoms(100.0, 0, 10.0)
        with self.assertRaises(ValueError):
            equilibrated_from([1, 2, 3], block=1, tolerance=1)


if __name__ == "__main__":
    unittest.main()
