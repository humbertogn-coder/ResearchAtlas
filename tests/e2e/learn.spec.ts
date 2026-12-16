import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { demo } from '../support/env';
import { seed } from '../support/seed-facts';
import { clearProgress, signIn, trackErrors } from './helpers';

test.describe('signing in', () => {
  test('sends signed-out visitors to the sign-in page', async ({ page }) => {
    await page.goto('/learn');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  });

  test('explains a failed sign-in without saying which part was wrong', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(demo.northStudent);
    await page.getByLabel('Password').fill('not-the-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.locator('form').getByRole('alert')).toHaveText('The email or password is not correct.');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('shows a role-aware home page and signs out again', async ({ page }) => {
    await signIn(page, demo.northStudent);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Northfield Computational Materials Lab (synthetic demo)');
    await expect(page.getByText('Signed in as Sam Okafor (demo student), member')).toBeVisible();
    await expect(page.getByText('Synthetic demo data.')).toBeVisible();
    await expect(page.getByText('Restricted screening study (demo)')).toBeVisible();

    await page.getByRole('button', { name: /account menu/ }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('does not show a restricted project to the PI', async ({ page }) => {
    await signIn(page, demo.northPi);
    await expect(page.getByText('Ion transport barriers in a model solid electrolyte (demo)')).toBeVisible();
    await expect(page.getByText('Restricted screening study (demo)')).toHaveCount(0);
  });
});

test.describe('modules that are not built', () => {
  test('are labelled as planned instead of pretending to work', async ({ page }) => {
    await signIn(page, demo.northStudent);
    const nav = page.getByRole('navigation', { name: 'Modules' });
    for (const name of ['Projects', 'Library', 'Compute', 'Team', 'Assistant']) {
      await expect(nav.getByRole('link', { name: new RegExp(`^${name}\\s*Planned$`) })).toBeVisible();
    }
    await nav.getByRole('link', { name: /Compute/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Compute' })).toBeVisible();
    await expect(page.getByText('Planned for phase 4. Not built yet.')).toBeVisible();
  });
});

test.describe('learning', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, demo.northStudent);
    await clearProgress(page);
  });

  test.afterEach(async ({ page }) => {
    await clearProgress(page);
  });

  test('saves lesson progress and keeps it after a reload and a new sign-in', async ({ page, browser }) => {
    await page.goto('/learn');
    const onboarding = page.getByTestId('path-computational-materials-onboarding');
    await expect(onboarding.getByText('0 of 4 completed')).toBeVisible();
    await page.getByRole('list').getByRole('link', { name: 'Arrhenius rates' }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: 'Arrhenius rates' })).toBeVisible();
    await expect(page.getByTestId('review-banner')).toContainText('Draft, not reviewed');

    const progress = page.getByTestId('lesson-progress');
    await expect(progress).toContainText('Not started');
    await progress.getByRole('button', { name: 'Start lesson' }).click();
    await expect(progress).toContainText('In progress');
    await progress.getByRole('button', { name: 'Mark as completed' }).click();
    await expect(progress.getByRole('status')).toHaveText('Progress saved: completed.');

    await page.reload();
    await expect(page.getByTestId('lesson-progress')).toContainText('Completed');

    await page.goto('/learn');
    await expect(page.getByTestId('path-computational-materials-onboarding').getByText('1 of 4 completed')).toBeVisible();
    await page.goto('/');
    await expect(page.getByText('1 of 4 lessons completed')).toBeVisible();

    // A separate browser session of the same person sees the saved state...
    const again = await browser.newContext();
    const secondPage = await again.newPage();
    await signIn(secondPage, demo.northStudent);
    await secondPage.goto('/learn/lessons/arrhenius-rates');
    await expect(secondPage.getByTestId('lesson-progress')).toContainText('Completed');
    await again.close();

    // ...and another person does not.
    const other = await browser.newContext();
    const piPage = await other.newPage();
    await signIn(piPage, demo.northPi);
    await piPage.goto('/learn/lessons/arrhenius-rates');
    await expect(piPage.getByTestId('lesson-progress')).toContainText('Not started');
    await other.close();
  });

  test('shows the lesson sections, prerequisites and unverified references', async ({ page }) => {
    await page.goto('/learn/lessons/kmc-event-selection');
    for (const section of ['Concept', 'Theory', 'Code', 'Example', 'Try it', 'References']) {
      await expect(page.getByRole('heading', { level: 2, name: section, exact: true })).toBeVisible();
    }
    await expect(page.getByText('def select_event')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Assumptions in this lesson' })).toBeVisible();
    const buildsOn = page.getByRole('region', { name: 'Builds on' });
    await expect(buildsOn.getByRole('link', { name: 'Arrhenius rate expression' })).toBeVisible();
    await expect(page.getByText('Not yet checked against the source.').first()).toBeVisible();
  });

  test('offers the concept map as a keyboard-operable list', async ({ page }) => {
    await page.goto('/learn?reach=all');
    await expect(page.getByRole('img', { name: new RegExp(`Concept map with ${seed.north.concepts} concepts`) })).toBeVisible();

    // Switch to the list with the keyboard only.
    await page.getByRole('button', { name: 'List', exact: true }).focus();
    await page.keyboard.press('Enter');
    const table = page.getByRole('table', { name: /Concepts in this neighborhood/ });
    await expect(table).toBeVisible();
    await expect(table.getByRole('row')).toHaveCount(seed.north.concepts + 1);

    // Open a concept from the list; focus moves to its details.
    await table.getByRole('button', { name: 'Density functional theory (DFT)' }).focus();
    await page.keyboard.press('Enter');
    const detail = page.getByTestId('concept-detail');
    await expect(detail.getByRole('heading', { name: 'Density functional theory (DFT)' })).toBeFocused();
    await expect(detail).toContainText('Quantum mechanics essentials');
    await expect(detail).toContainText('Crystalline solids and periodicity');
    await expect(detail.getByRole('link', { name: 'DFT basics' })).toBeVisible();

    // Follow a prerequisite inside the panel, then close it with Escape.
    await detail.getByRole('button', { name: 'Quantum mechanics essentials' }).focus();
    await page.keyboard.press('Enter');
    await expect(detail.getByRole('heading', { name: 'Quantum mechanics essentials' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('concept-detail')).toHaveCount(0);
  });

  test('filters the neighborhood and recenters the map', async ({ page }) => {
    await page.goto('/learn?reach=all&view=list');
    const table = page.getByRole('table', { name: /Concepts in this neighborhood/ });
    await page.getByLabel('Topic').selectOption('kinetics');
    await expect(table.getByRole('row')).toHaveCount(seed.north.kineticsConcepts + 1);
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(table.getByRole('row')).toHaveCount(seed.north.concepts + 1);

    await page.getByLabel('Centered on').selectOption({ label: 'Kinetic Monte Carlo (kMC)' });
    await expect(page).toHaveURL(/focus=/);
    await page.getByRole('button', { name: '1 link away' }).click();
    await expect(table.getByRole('row')).toHaveCount(seed.north.kmcNeighborhood.length + 1);
    await expect(table).toContainText('map center');
  });

  test('finds concepts and lessons from the search box', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('/');
    await expect(page.getByRole('searchbox', { name: 'Search this workspace' })).toBeFocused();
    await page.keyboard.type('kinetic');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=kinetic/);
    const results = page.getByRole('list', { name: 'Search results' });
    await expect(results.getByRole('link', { name: 'Kinetic Monte Carlo (kMC)' })).toBeVisible();
    await expect(results.getByRole('link', { name: 'kMC event selection' })).toBeVisible();
  });

  test('runs the Arrhenius and kMC widgets', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/learn/lessons/arrhenius-rates');
    const arrhenius = page.getByTestId('widget-arrhenius-rate');
    await expect(arrhenius.getByTestId('arrhenius-rate')).toHaveText('3.98 × 10⁴ s⁻¹');
    await arrhenius.getByLabel('Temperature T').fill('400');
    await expect(arrhenius.getByTestId('arrhenius-rate')).toHaveText('5.02 × 10⁶ s⁻¹');
    await expect(arrhenius.getByRole('img', { name: /Rate constant against temperature/ })).toBeVisible();
    await expect(arrhenius.locator('.js-plotly-plot')).toBeVisible();

    await page.goto('/learn/lessons/kmc-event-selection');
    const kmc = page.getByTestId('widget-kmc-event-selection');
    await expect(kmc.getByTestId('kmc-last-step')).toContainText('No step taken yet');
    await kmc.getByRole('button', { name: 'Take one step' }).click();
    await expect(kmc.getByTestId('kmc-last-step')).toContainText(/Step 1: u₁ = 0\.\d{4}/);
    await kmc.getByRole('button', { name: 'Run 1,000 steps' }).click();
    await expect(kmc.getByTestId('kmc-last-step')).toContainText('Step 1,001');
    const counts = await kmc.getByTestId('kmc-table').locator('tbody tr td:nth-child(5)').allTextContents();
    expect(counts.map((c) => Number(c.replace(/,/g, ''))).reduce((a, b) => a + b, 0)).toBe(1001);

    // Invalid input is explained and disables the simulation.
    await kmc.getByRole('spinbutton', { name: 'Event 0' }).fill('-1');
    await expect(kmc.getByRole('alert')).toHaveText('Every rate must be a number that is zero or larger.');
    await expect(kmc.getByRole('button', { name: 'Take one step' })).toBeDisabled();
    expect(errors).toEqual([]);
  });

  test('remembers the chosen theme', async ({ page }) => {
    await page.goto('/learn');
    await page.emulateMedia({ colorScheme: 'light' });
    await page.getByRole('button', { name: 'Switch between light and dark theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});

test.describe('languages, levels and figures', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, demo.northStudent);
  });

  test('switches the interface and the lessons to Spanish and back', async ({ page }) => {
    await page.goto('/learn');
    await page.getByTestId('language-switch').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Aprender' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.getByRole('navigation', { name: 'Modules' }).getByRole('link', { name: 'Inicio' })).toBeVisible();

    // A translated lesson: Spanish text and section headings, same figure.
    await page.goto('/learn/lessons/sei-basics');
    await expect(page.getByRole('heading', { level: 1, name: 'La SEI: una capa protectora que se construye sola' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Concepto', exact: true })).toBeVisible();
    await expect(page.getByTestId('widget-sei-growth')).toBeVisible();
    await expect(page.locator('article')).toHaveAttribute('lang', 'es');

    // A lesson without a translation says so and keeps the English text.
    await page.goto('/learn/lessons/dft-basics');
    await expect(page.getByTestId('translation-note')).toContainText('todavía no tiene traducción');
    await expect(page.locator('article')).toHaveAttribute('lang', 'en');

    await page.getByTestId('language-switch').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByTestId('translation-note')).toHaveCount(0);
  });

  test('filters lessons by level and groups each topic of a track', async ({ page }) => {
    await page.goto('/learn');
    const track = page.getByTestId('path-track-battery-interface');
    await expect(track.getByText('Topic 3:')).toBeVisible();
    await expect(track.getByRole('link', { name: 'The SEI: a protective layer that builds itself' })).toBeVisible();
    await expect(track.getByRole('link', { name: 'How the SEI forms and why it keeps growing' })).toBeVisible();

    await page.getByTestId('level-filter').getByRole('link', { name: 'Basic' }).click();
    await expect(page).toHaveURL(/level=introductory/);
    await expect(track.getByRole('link', { name: 'The SEI: a protective layer that builds itself' })).toBeVisible();
    await expect(track.getByRole('link', { name: 'How the SEI forms and why it keeps growing' })).toHaveCount(0);
  });

  test('runs an animation and a lab figure without errors', async ({ page }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/learn/lessons/free-energy-basics');
    const figure = page.getByTestId('widget-free-energy-landscape');
    // With reduced motion the animation starts paused, and one step can be taken by hand.
    await expect(figure.getByRole('button', { name: 'Play' })).toBeVisible();
    await figure.getByRole('button', { name: 'Pull window by window' }).click();
    await figure.getByRole('button', { name: 'Play' }).click();
    await expect(figure.getByText(/Windows done: [1-9]/)).toBeVisible({ timeout: 10_000 });

    await page.goto('/learn/lessons/oer-computational-hydrogen-electrode');
    const lab = page.getByTestId('widget-oer-lab');
    await lab.getByLabel('Impose the scaling relation G(OOH*) = G(OH*) + 3.2 eV').check();
    await expect(lab).toContainText('overpotential η = 0.47 V');
    expect(errors).toEqual([]);
  });
});

test.describe('workspace isolation', () => {
  test('answers "not found" for a lesson of another workspace', async ({ page }) => {
    await signIn(page, demo.northStudent);
    const response = await page.goto('/learn/lessons/md-time-step');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Not found in this workspace' })).toBeVisible();
    await expect(page.getByText('velocity Verlet')).toHaveCount(0);
  });

  test('does not center the map on a concept of another workspace', async ({ page, browser }) => {
    const other = await browser.newContext();
    const harborPage = await other.newPage();
    await signIn(harborPage, demo.harborPi);
    const graph = await (await harborPage.request.get('/api/v1/graph/neighborhood')).json();
    const foreignConcept = graph.nodes[0] as { id: string; title: string };
    await other.close();

    await signIn(page, demo.northStudent);
    await page.goto(`/learn?focus=${foreignConcept.id}&view=list`);
    await expect(page.getByText('That concept is not available in this workspace.')).toBeVisible();
    await expect(page.getByText('Classical force fields')).toHaveCount(0);
    await expect(page.getByText('Free-energy calculations')).toHaveCount(0);
  });

  test('limits a guest to shared material and follows the workspace switcher', async ({ page }) => {
    await signIn(page, demo.visitor);
    // The account belongs to two workspaces; start in the one where it is a guest.
    await page.getByRole('button', { name: /Switch workspace/ }).click();
    await page.getByRole('button', { name: /Northfield Computational Materials Lab/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Northfield');
    await expect(page.getByText('As a guest you see only what this workspace has explicitly shared with guests.')).toBeVisible();
    await expect(page.getByText('No projects are visible to you in this workspace')).toBeVisible();

    await page.goto('/learn?reach=all&view=list');
    await expect(page.getByRole('table', { name: /Concepts in this neighborhood/ }).getByRole('row')).toHaveCount(seed.north.guestSharedConcepts + 1);
    await expect(page.getByText('0 of 1 completed')).toBeVisible();
    await expect(page.getByRole('link', { name: 'DFT basics' })).toHaveCount(0);
    expect((await page.goto('/learn/lessons/dft-basics'))?.status()).toBe(404);

    // Switch to the workspace where the same person is a full member.
    await page.goto('/');
    await page.getByRole('button', { name: /Switch workspace/ }).click();
    await page.getByRole('button', { name: /Harbor Biophysics Group/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Harbor Biophysics Group');
    await page.goto('/learn');
    await expect(page.getByRole('link', { name: 'Molecular dynamics: the time step' }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Python and Linux: first steps' })).toHaveCount(0);
  });
});

test.describe('accessibility', () => {
  test('has no serious automated accessibility violations on the main screens', async ({ page }) => {
    await page.goto('/login');
    const check = async (label: string) => {
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${label}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`)).toEqual([]);
    };
    await check('login');
    await signIn(page, demo.northStudent);
    await check('home');
    await page.goto('/learn?reach=all&view=list');
    await check('learn list');
    await page.goto('/learn?view=map');
    await expect(page.getByTestId('concept-map')).toBeVisible();
    await check('learn map');
    await page.goto('/learn/lessons/dft-basics');
    await check('lesson');
    await page.goto('/learn/lessons/kmc-event-selection');
    await expect(page.getByTestId('widget-kmc-event-selection').getByRole('button', { name: 'Take one step' })).toBeVisible();
    await check('lesson with widget');
    await page.goto('/learn/lessons/sei-basics');
    await expect(page.getByTestId('widget-sei-growth')).toBeVisible();
    await check('basic lesson with an animation');
    await page.goto('/learn/lessons/sei-formation-and-growth');
    await expect(page.getByTestId('widget-sei-growth-lab')).toBeVisible();
    await check('intermediate lesson with a lab figure');
    await page.getByTestId('language-switch').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await check('lesson in Spanish');
    await page.getByTestId('language-switch').click();
    await page.goto('/history');
    await check('planned module');
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/learn/lessons/arrhenius-rates');
    await check('lesson, dark theme');
  });
});
