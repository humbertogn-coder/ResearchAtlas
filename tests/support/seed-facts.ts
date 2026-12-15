/**
 * Facts about the synthetic seed (db/seed/demo-data.mjs and content/learning)
 * that tests rely on. tests/db/rls.test.ts checks them against the database,
 * so a change to the seed shows up as one failing test that points here.
 */
export const seed = {
  north: {
    /** Concepts, methods, software and materials in the Learn graph. */
    concepts: 46,
    links: 76,
    lessons: 15,
    /** Synthetic bibliographic records; `works` leaves out earlier versions of a published work. */
    publications: { records: 22, works: 20, withDoi: 18, unverified: 2, firstYear: 2016, lastYear: 2025 },
    /** References across the current versions of all lessons. */
    citations: 38,
    /** Concepts tagged "kinetics". */
    kineticsConcepts: 6,
    /** Kinetic Monte Carlo plus its direct neighbors. */
    kmcNeighborhood: [
      'arrhenius-rate',
      'kinetic-monte-carlo',
      'molecular-dynamics',
      'multiscale-modeling',
      'nudged-elastic-band',
      'python-basics',
    ],
    /** Steps of the onboarding path, the first one shown on Home. */
    onboardingSteps: 4,
    guestSharedConcepts: 3,
  },
  harbor: { concepts: 6, lessons: 1 },
} as const;

/** Lessons, concepts and links together: everything a reviewer can approve. */
export const northReviewable = seed.north.lessons + seed.north.concepts + seed.north.links;
