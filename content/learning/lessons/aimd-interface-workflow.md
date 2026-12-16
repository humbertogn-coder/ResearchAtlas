---
title: "Setting up an AIMD simulation of an electrode–electrolyte interface"
summary: "A step-by-step recipe for building, running and analyzing an ab initio molecular dynamics simulation of a metal anode in contact with an electrolyte, with the checks that make the result reproducible."
level: intermediate
estimated_minutes: 45
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Choose a slab, an electrolyte region and a vacuum for an interface cell, and count its atoms.
  - Write a starting input for a Born–Oppenheimer NVT run and justify each setting.
  - Decide when a run is equilibrated, using block averages.
  - Plan the analysis that turns a trajectory into electron counts, reaction products and structures.
  - List what such a simulation cannot tell you.
assumptions:
  - The settings are common starting points from the literature, not recommendations for a specific system; each must be tested.
  - The electrode potential is not controlled; the metal simply provides electrons.
  - Numbers in the example are illustrative; the temperature trace is synthetic.
references:
  - id: marx-hutter-2009
    citation: "Marx, D., & Hutter, J. (2009). Ab Initio Molecular Dynamics: Basic Theory and Advanced Methods. Cambridge University Press."
  - id: grimme-2010
    citation: "Grimme, S., Antony, J., Ehrlich, S., & Krieg, H. (2010). A consistent and accurate ab initio parametrization of density functional dispersion correction (DFT-D) for the 94 elements H–Pu. The Journal of Chemical Physics, 132, 154104."
    doi: "10.1063/1.3382344"
  - id: martinez-2009
    citation: "Martínez, L., Andrade, R., Birgin, E. G., & Martínez, J. M. (2009). PACKMOL: a package for building initial configurations for molecular dynamics simulations. Journal of Computational Chemistry, 30, 2157–2164."
    doi: "10.1002/jcc.21224"
  - id: henkelman-2006
    citation: "Henkelman, G., Arnaldsson, A., & Jónsson, H. (2006). A fast and robust algorithm for Bader decomposition of charge density. Computational Materials Science, 36, 354–360."
    doi: "10.1016/j.commatsci.2005.04.010"
---

## Concept

An AIMD simulation of a metal anode in contact with an electrolyte answers questions no experiment can watch directly: which molecule takes the first electron, how fast a salt anion falls apart, what the first solid products are, and how lithium ions are coordinated at the surface. It covers only tens of picoseconds and a few hundred atoms, so the setup decides whether the result means anything. This lesson walks through that setup in the order you would do it.

Build a cell and watch how quickly the atom count, and the cost, grows:

{{widget:interface-cell-lab}}

## Theory

**1. The electrode slab.**
- Pick a low-index facet of the metal, for example (100) or (110) for body-centered cubic lithium.
- Use enough layers that the middle behaves like bulk: four to six is common. Fix the bottom one or two layers at bulk positions.
- Make the lateral cell large enough for several molecules to touch the surface without touching their own periodic images: 1–1.5 nm is typical.

**2. The electrolyte region.**
- Fill it at the experimental density, with the experimental salt-to-solvent ratio, rounded to whole molecules. With small cells the rounding matters: one salt unit more or less can change the concentration by 50%.
- Pack the molecules with a tool such as Packmol, keeping at least 2 Å between atoms, then relax or pre-equilibrate the liquid with classical MD while keeping the slab fixed.

**3. Vacuum or sandwich.** Either leave 10–15 Å of vacuum above the liquid and add a dipole correction, or let the electrolyte fill the whole gap between the slab and its periodic image. A vacuum adds a liquid–vacuum surface; a sandwich removes it but adds a second metal contact.

**4. Electronic structure.** A GGA functional such as PBE with a dispersion correction (for example DFT-D3), PAW potentials, a plane-wave cutoff around 400 eV, and Γ-point sampling for cells this size are common choices. Turn on spin polarization if radicals can form, which is likely when molecules are reduced. Check the cutoff and the k-points on a few snapshots before the long run.

**5. Dynamics.**
- Run NVT with a Nosé–Hoover thermostat near room temperature. A somewhat higher temperature (330–400 K) is sometimes used to speed up events; say so when you report it.
- Use a time step of about 1 fs, or 0.5 fs if hydrogen is present, unless hydrogen is given the mass of deuterium.
- Plan 10–30 ps. Discard the equilibration part, decided from block averages of the temperature and energy, not by eye.

**6. Analysis.**
- **Electron counts:** Bader charges summed over each molecule, frame by frame. A molecule whose charge changes by −1 or −2 has been reduced, and the time of the change says when.
- **Bond breaking:** distances of the bonds you expect to break, with a threshold.
- **Products and structure:** fragments, Li–O and Li–F radial distribution functions, coordination numbers.
- **Statistics:** one trajectory is one event history. Repeat from different initial configurations before drawing conclusions.

**7. What it cannot tell you.** The simulation sees picoseconds, not the hours over which an interphase grows. The electrode potential is not controlled, so the metal acts as an unlimited electron source. The cell is far smaller than any real interface. Use these results for mechanisms and first products; use kinetic Monte Carlo, mesoscale or continuum models for growth.

## Code

The script plans a cell, compares its cost with a 200-atom reference, writes a starting VASP input for NVT dynamics, and finds the equilibration point of a synthetic temperature trace.

{{example:aimd_interface_setup.py}}

## Example

```text
electrolyte: 17 solvent, 2 salt, 292 atoms
slab: 80 atoms; total 372 atoms; cost per step x6.4 of a 200-atom cell
SYSTEM = metal | electrolyte AIMD (starting point)
PREC = Normal; ENCUT = 400; EDIFF = 1E-5; ALGO = Fast; LREAL = Auto
ISMEAR = 0; SIGMA = 0.05
IVDW = 11            ! DFT-D3 dispersion
ISPIN = 1            ! 2 if radicals or open shells can form
ISYM = 0
IBRION = 0; POTIM = 1.0; NSW = 15000
MDALGO = 2; SMASS = 0; TEBEG = 330; TEEND = 330   ! Nose-Hoover NVT
LWAVE = .FALSE.; LCHARG = .FALSE.
equilibrated after step 1250; mean of the rest 330.4 K
```

A 4 × 4 lithium (100) slab with five layers and 16 Å of a 1 M ether electrolyte already holds 372 atoms and costs six times more per step than a 200-atom cell. At 1 fs per step, 15,000 steps give 15 ps, of which the first 1.25 ps are equilibration here.

The INCAR is a starting point. Tags and defaults change between code versions, so check each one in the manual of the version you run, and keep the input files with the results so that anyone can repeat the run.

Try it yourself: double the electrolyte thickness to 32 Å. How many atoms does the cell have, and how much more does each step cost?
