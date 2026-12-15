/** Navigation and roadmap status of every product module. */
export interface ModuleInfo {
  key: string;
  label: string;
  href: string;
  status: 'available' | 'planned';
  /** Roadmap phase in docs/roadmap.md. */
  phase: number;
  description: string;
  planned: string[];
}

export const modules: ModuleInfo[] = [
  {
    key: 'home',
    label: 'Home',
    href: '/',
    status: 'available',
    phase: 1,
    description: 'Your workspace, your learning and the projects you can see.',
    planned: [],
  },
  {
    key: 'learn',
    label: 'Learn',
    href: '/learn',
    status: 'available',
    phase: 1,
    description: 'Concept map, lessons, prerequisites and your own progress.',
    planned: [],
  },
  {
    key: 'history',
    label: 'History',
    href: '/history',
    status: 'available',
    phase: 2,
    description: 'The publication record of a group: what was published, when, where and by whom.',
    planned: [],
  },
  {
    key: 'projects',
    label: 'Projects',
    href: '/projects',
    status: 'planned',
    phase: 3,
    description: 'Questions, hypotheses, milestones and decisions for each project, linked to their evidence.',
    planned: [
      'Project pages with tasks, research log, evidence and files',
      'Milestones with acceptance criteria and dependencies',
      'Contribution records confirmed by the people involved',
    ],
  },
  {
    key: 'library',
    label: 'Library',
    href: '/library',
    status: 'planned',
    phase: 3,
    description: 'Versioned files and references with checksums and provenance.',
    planned: ['Uploads and authorized external references', 'Version history and provenance for every artifact'],
  },
  {
    key: 'compute',
    label: 'Compute',
    href: '/compute',
    status: 'planned',
    phase: 4,
    description: 'Job status and scientific progress from existing schedulers, read-only.',
    planned: [
      'Manual import and a simulator first; no live cluster connection',
      'Scheduler state kept separate from scientific validation',
      'Time estimates shown as ranges, with the age of the data',
    ],
  },
  {
    key: 'team',
    label: 'Team',
    href: '/team',
    status: 'planned',
    phase: 3,
    description: 'Members, mentoring and handoffs, organized around projects.',
    planned: ['Agreed deliverables and voluntary updates', 'No individual scores, rankings or activity tracking'],
  },
  {
    key: 'assistant',
    label: 'Assistant',
    href: '/assistant',
    status: 'planned',
    phase: 5,
    description: 'Answers grounded in sources you are allowed to read, with citations.',
    planned: ['Permission-filtered retrieval with citations', 'Suggestions that a person reviews before anything changes'],
  },
  {
    key: 'settings',
    label: 'Settings',
    href: '/settings',
    status: 'available',
    phase: 1,
    description: 'Members of the workspace and who reviews and curates its content.',
    planned: [],
  },
];

export const plannedModules = modules.filter((module) => module.status === 'planned');
