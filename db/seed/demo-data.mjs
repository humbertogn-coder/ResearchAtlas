// SYNTHETIC DEMO DATA ONLY.
//
// Every workspace, person, project and record below is invented for local
// development, tests and public demos. Nothing here describes a real research
// group, a real person or real research results. Email addresses use the
// reserved `.example` top-level domain and cannot receive mail.

export const DEMO_EMAIL_DOMAIN = 'atlas-demo.example';

export const users = [
  { key: 'north-owner', email: `owner.north@${DEMO_EMAIL_DOMAIN}`, displayName: 'Morgan Vale (demo lab manager)', careerStage: 'Lab manager' },
  { key: 'north-pi', email: `pi.north@${DEMO_EMAIL_DOMAIN}`, displayName: 'Dr. Alex Rivera (demo PI)', careerStage: 'Principal investigator' },
  { key: 'north-student', email: `student.north@${DEMO_EMAIL_DOMAIN}`, displayName: 'Sam Okafor (demo student)', careerStage: 'PhD student' },
  { key: 'visitor', email: `visitor@${DEMO_EMAIL_DOMAIN}`, displayName: 'Jamie Chen (demo visitor)', careerStage: 'Visiting researcher' },
  { key: 'harbor-pi', email: `pi.harbor@${DEMO_EMAIL_DOMAIN}`, displayName: 'Dr. Priya Nair (demo PI)', careerStage: 'Principal investigator' },
  { key: 'harbor-student', email: `student.harbor@${DEMO_EMAIL_DOMAIN}`, displayName: 'Leo Martins (demo student)', careerStage: 'PhD student' },
];

const northfield = {
  slug: 'northfield-materials',
  name: 'Northfield Computational Materials Lab (synthetic demo)',
  description: 'A fictional computational materials science group used to demonstrate ResearchAtlas.',
  discipline: 'Computational materials science',
  members: [
    { user: 'north-owner', role: 'owner' },
    { user: 'north-pi', role: 'pi' },
    { user: 'north-student', role: 'member' },
    { user: 'visitor', role: 'guest' },
  ],
  projects: [
    {
      slug: 'ion-transport-barriers',
      name: 'Ion transport barriers in a model solid electrolyte (demo)',
      summary: 'Synthetic example project. Visible to all full members of the workspace.',
      visibility: 'workspace',
      status: 'active',
      members: [
        { user: 'north-pi', role: 'lead' },
        { user: 'north-student', role: 'editor' },
      ],
    },
    {
      slug: 'restricted-screening-study',
      name: 'Restricted screening study (demo)',
      summary: 'Synthetic example of a restricted project. Visible to its project members only, whatever their workspace role.',
      visibility: 'restricted',
      status: 'planned',
      members: [{ user: 'north-student', role: 'lead' }],
    },
  ],
  entities: [
    { slug: 'python-basics', type: 'software', title: 'Python for research scripting', summary: 'Reading files, parsing text and automating analysis with small Python scripts.', tags: ['programming'], access: 'guest_shared' },
    { slug: 'linux-shell', type: 'software', title: 'Linux shell essentials', summary: 'Navigating directories, inspecting text files and combining commands with pipes.', tags: ['programming', 'hpc'], access: 'guest_shared' },
    { slug: 'hpc-batch-jobs', type: 'concept', title: 'Batch jobs on a shared cluster', summary: 'Why long calculations go through a scheduler, and what a job script declares.', tags: ['hpc'], access: 'guest_shared' },
    { slug: 'quantum-mechanics-basics', type: 'concept', title: 'Quantum mechanics essentials', summary: 'Wavefunctions, operators and the Schrödinger equation at the level needed for electronic structure.', tags: ['theory'] },
    { slug: 'crystalline-solids', type: 'concept', title: 'Crystalline solids and periodicity', summary: 'Lattices, unit cells, reciprocal space and Bloch states.', tags: ['materials'] },
    { slug: 'density-functional-theory', type: 'method', title: 'Density functional theory (DFT)', summary: 'Ground-state electronic structure from the electron density through the Kohn–Sham equations.', tags: ['electronic-structure'] },
    { slug: 'exchange-correlation', type: 'concept', title: 'Exchange–correlation functionals', summary: 'The approximated part of DFT: LDA, GGA and hybrid functionals and what each costs.', tags: ['electronic-structure'] },
    { slug: 'basis-and-convergence', type: 'concept', title: 'Basis sets, k-points and convergence', summary: 'Numerical settings that must be tightened until the reported property stops changing.', tags: ['electronic-structure'] },
    { slug: 'statistical-mechanics', type: 'concept', title: 'Statistical mechanics essentials', summary: 'Ensembles, the Boltzmann distribution and how averages connect to observables.', tags: ['theory'] },
    { slug: 'chemical-kinetics', type: 'concept', title: 'Chemical kinetics', summary: 'Rate laws, rate constants and elementary steps.', tags: ['kinetics'] },
    { slug: 'arrhenius-rate', type: 'concept', title: 'Arrhenius rate expression', summary: 'How a barrier and a temperature set the rate of a thermally activated process.', tags: ['kinetics'] },
    { slug: 'transition-state-theory', type: 'concept', title: 'Transition state theory', summary: 'Rates as an equilibrium flux through a dividing surface at the barrier top.', tags: ['kinetics', 'theory'] },
    { slug: 'kinetic-monte-carlo', type: 'method', title: 'Kinetic Monte Carlo (kMC)', summary: 'State-to-state dynamics driven by a catalog of events and their rates.', tags: ['kinetics', 'simulation'] },
    { slug: 'molecular-dynamics', type: 'method', title: 'Molecular dynamics (MD)', summary: 'Integrating the classical equations of motion of atoms to sample trajectories.', tags: ['simulation'] },
    { slug: 'ab-initio-md', type: 'method', title: 'Ab initio molecular dynamics (AIMD)', summary: 'Molecular dynamics with forces computed from electronic structure at every step.', tags: ['simulation', 'electronic-structure'] },
  ],
  relationships: [
    { source: 'hpc-batch-jobs', type: 'requires', target: 'linux-shell', access: 'guest_shared', rationale: 'Job scripts are shell scripts.' },
    { source: 'density-functional-theory', type: 'requires', target: 'quantum-mechanics-basics', rationale: 'The Kohn–Sham equations are single-particle Schrödinger-like equations.' },
    { source: 'density-functional-theory', type: 'requires', target: 'crystalline-solids', rationale: 'Periodic calculations rely on Bloch states and k-point sampling.' },
    { source: 'exchange-correlation', type: 'requires', target: 'density-functional-theory', rationale: 'Functionals approximate one term of the Kohn–Sham energy.' },
    { source: 'basis-and-convergence', type: 'requires', target: 'density-functional-theory', rationale: 'Convergence settings only make sense once the equations being solved are known.' },
    { source: 'basis-and-convergence', type: 'uses', target: 'python-basics', rationale: 'Convergence scans are usually scripted.' },
    { source: 'arrhenius-rate', type: 'requires', target: 'chemical-kinetics', rationale: 'The expression gives the rate constant of an elementary step.' },
    { source: 'transition-state-theory', type: 'requires', target: 'statistical-mechanics', rationale: 'The rate is derived from equilibrium populations.' },
    { source: 'transition-state-theory', type: 'requires', target: 'arrhenius-rate', rationale: 'The theory gives the empirical expression a microscopic meaning.' },
    { source: 'kinetic-monte-carlo', type: 'requires', target: 'arrhenius-rate', rationale: 'Event rates are commonly computed from barriers.' },
    { source: 'kinetic-monte-carlo', type: 'requires', target: 'python-basics', rationale: 'The introductory examples are written in Python.' },
    { source: 'molecular-dynamics', type: 'requires', target: 'statistical-mechanics', rationale: 'Trajectories are interpreted as samples of an ensemble.' },
    { source: 'ab-initio-md', type: 'requires', target: 'molecular-dynamics', rationale: 'Same equations of motion, different source of forces.' },
    { source: 'ab-initio-md', type: 'requires', target: 'density-functional-theory', rationale: 'Forces come from an electronic structure calculation.' },
    { source: 'ab-initio-md', type: 'uses', target: 'hpc-batch-jobs', rationale: 'Runs are long and go through a scheduler.' },
    { source: 'density-functional-theory', type: 'uses', target: 'hpc-batch-jobs', rationale: 'Production calculations run on a cluster.' },
    { source: 'kinetic-monte-carlo', type: 'related_to', target: 'molecular-dynamics', rationale: 'Both simulate time evolution, at very different time scales. Thematic link, not a prerequisite.' },
  ],
  lessons: [
    { slug: 'python-and-linux-first-steps', concept: { type: 'software', slug: 'python-basics' }, access: 'guest_shared' },
    { slug: 'dft-basics', concept: { type: 'method', slug: 'density-functional-theory' } },
    { slug: 'arrhenius-rates', concept: { type: 'concept', slug: 'arrhenius-rate' } },
    { slug: 'kmc-event-selection', concept: { type: 'method', slug: 'kinetic-monte-carlo' } },
  ],
  paths: [
    {
      slug: 'computational-materials-onboarding',
      title: 'Onboarding: computational materials foundations',
      description: 'A first route through the tools and ideas a new group member meets in their first weeks.',
      access: 'guest_shared',
      steps: [
        { lesson: 'python-and-linux-first-steps', note: 'Start here if the shell is new to you.' },
        { lesson: 'dft-basics', note: 'The method behind most barriers and energies you will read about.' },
        { lesson: 'arrhenius-rates', note: 'From a barrier to a rate.' },
        { lesson: 'kmc-event-selection', note: 'From rates to time evolution.' },
      ],
    },
  ],
};

const harbor = {
  slug: 'harbor-biophysics',
  name: 'Harbor Biophysics Group (synthetic demo)',
  description: 'A second fictional group, in a different discipline, used to verify workspace isolation.',
  discipline: 'Computational biophysics',
  members: [
    { user: 'harbor-pi', role: 'pi' },
    { user: 'harbor-student', role: 'member' },
    { user: 'visitor', role: 'member' },
  ],
  projects: [
    {
      slug: 'membrane-permeation',
      name: 'Small-molecule membrane permeation (demo)',
      summary: 'Synthetic example project of the second workspace.',
      visibility: 'workspace',
      status: 'active',
      members: [
        { user: 'harbor-pi', role: 'lead' },
        { user: 'harbor-student', role: 'editor' },
      ],
    },
  ],
  entities: [
    { slug: 'python-basics', type: 'software', title: 'Python for trajectory analysis', summary: 'Scripting the analysis of simulation output.', tags: ['programming'] },
    { slug: 'statistical-mechanics', type: 'concept', title: 'Statistical mechanics essentials', summary: 'Ensembles and averages for biomolecular simulation.', tags: ['theory'] },
    { slug: 'force-fields', type: 'concept', title: 'Classical force fields', summary: 'Bonded and non-bonded terms that approximate the potential energy surface.', tags: ['simulation'] },
    { slug: 'molecular-dynamics', type: 'method', title: 'Molecular dynamics (MD)', summary: 'Integrating the equations of motion of a biomolecular system.', tags: ['simulation'] },
    { slug: 'integration-time-step', type: 'concept', title: 'Time integration and the time step', summary: 'Velocity Verlet, stability and energy conservation.', tags: ['simulation'] },
    { slug: 'free-energy-calculations', type: 'method', title: 'Free-energy calculations', summary: 'Estimating free-energy differences from biased or alchemical simulations.', tags: ['simulation', 'theory'] },
  ],
  relationships: [
    { source: 'molecular-dynamics', type: 'requires', target: 'statistical-mechanics', rationale: 'Trajectories are interpreted as samples of an ensemble.' },
    { source: 'molecular-dynamics', type: 'requires', target: 'force-fields', rationale: 'Forces come from the force field.' },
    { source: 'integration-time-step', type: 'requires', target: 'molecular-dynamics', rationale: 'The time step is a parameter of the integrator.' },
    { source: 'free-energy-calculations', type: 'requires', target: 'molecular-dynamics', rationale: 'Sampling is done with MD.' },
    { source: 'free-energy-calculations', type: 'requires', target: 'statistical-mechanics', rationale: 'Estimators are derived from ensemble averages.' },
    { source: 'molecular-dynamics', type: 'uses', target: 'python-basics', rationale: 'Analysis is scripted.' },
  ],
  lessons: [{ slug: 'md-time-step', concept: { type: 'concept', slug: 'integration-time-step' } }],
  paths: [
    {
      slug: 'md-foundations',
      title: 'Molecular dynamics foundations',
      description: 'Starting point for new members of the simulation team.',
      access: 'workspace',
      steps: [{ lesson: 'md-time-step', note: 'Check your integrator before anything else.' }],
    },
  ],
};

export const workspaces = [northfield, harbor];
