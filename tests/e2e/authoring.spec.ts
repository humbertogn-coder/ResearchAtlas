import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { demo } from '../support/env';
import { seed } from '../support/seed-facts';
import { signIn } from './helpers';

const PREFIX = 'E2E test concept';

/** Delete concepts left behind by these tests, through the API. The page must be signed in as a curator. */
async function sweep(page: Page): Promise<void> {
  const origin = new URL(page.url()).origin;
  const response = await page.request.get('/api/v1/graph/neighborhood');
  if (!response.ok()) return;
  for (const node of (await response.json()).nodes as { id: string; title: string; reviewStatus: string }[]) {
    if (!node.title.startsWith(PREFIX)) continue;
    if (node.reviewStatus === 'reviewed') {
      await page.request.post('/api/v1/reviews', { data: { targetType: 'entity', targetId: node.id, decision: 'reopened' }, headers: { origin } });
    }
    await page.request.delete(`/api/v1/concepts/${node.id}`, { headers: { origin } });
  }
}

test.describe('authoring concepts and links', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, demo.northPi);
    await sweep(page);
  });

  test.afterEach(async ({ page }) => {
    await sweep(page);
  });

  test('lets the PI add a concept, link it, edit it and delete it', async ({ page }) => {
    const title = `${PREFIX} umbrella sampling`;
    await page.goto('/learn');
    await page.getByRole('link', { name: 'Add a concept' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Add a concept' })).toBeVisible();

    const form = page.getByTestId('concept-form');
    await form.getByLabel('Title').fill(title);
    await form.getByLabel('Type').selectOption({ label: 'Method' });
    await form.getByLabel('Summary').fill('Biased sampling along a chosen coordinate.');
    await form.getByLabel('Topics').fill('Simulation, Free energy');
    await expect(form).toContainText('Will be saved as: simulation, free-energy.');
    await form.getByRole('button', { name: 'Create concept' }).click();

    // The new concept opens as a draft, version 1.
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page).toHaveURL(/\/learn\/concepts\/[0-9a-f-]{36}$/);
    await expect(page.getByText('Method, version 1.')).toBeVisible();
    await expect(page.getByTestId('concept-review')).toHaveText('Draft, not reviewed');

    // Link it: the reason is required.
    const links = page.getByTestId('link-editor');
    await expect(links).toContainText('This concept has no links yet.');
    await links.getByLabel('Other concept').selectOption({ label: 'Molecular dynamics (MD)' });
    const add = links.getByRole('button', { name: 'Add link' });
    await expect(add).toBeDisabled();
    await links.getByLabel('Reason for the link').fill('The bias is applied during a molecular dynamics run.');
    await add.click();
    await expect(links).toContainText(`${title} requires Molecular dynamics (MD)`);
    await expect(links).toContainText('Link added as a draft.');

    // It is part of the map for everyone in the workspace.
    await page.goto('/learn?reach=all&view=list');
    const table = page.getByRole('table', { name: /Concepts in this neighborhood/ });
    await expect(table.getByRole('row')).toHaveCount(seed.north.concepts + 2);
    const row = table.getByRole('row').filter({ hasText: title });
    await expect(row).toContainText('Molecular dynamics (MD)');
    await row.getByRole('button', { name: title }).click();
    await page.getByTestId('concept-detail').getByRole('link', { name: 'Edit concept and links' }).click();

    // Edit: a new version with a note in the history.
    const edit = page.getByTestId('concept-form');
    await edit.getByLabel('Title').fill(`${title} (US)`);
    await edit.getByLabel('What changed (optional)').fill('Added the abbreviation.');
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(edit.getByRole('status')).toHaveText('Saved as version 2. The concept is a draft until it is reviewed again.');
    await expect(page.getByRole('heading', { level: 1, name: `${title} (US)` })).toBeVisible();
    await expect(page.getByTestId('concept-history')).toContainText(`Version 2: ${title} (US), by Dr. Alex Rivera (demo PI)`);
    await expect(page.getByTestId('concept-history')).toContainText('Note: Added the abbreviation.');
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(edit.getByRole('status')).toHaveText('Nothing changed, so nothing was saved.');

    // Remove the link and delete the concept, each with a confirmation step.
    await page.getByTestId('link-editor').getByRole('button', { name: /^Remove link:/ }).click();
    await page.getByTestId('link-editor').getByRole('button', { name: 'Confirm removal' }).click();
    await expect(page.getByTestId('link-editor')).toContainText('This concept has no links yet.');
    await edit.getByRole('button', { name: 'Delete concept' }).click();
    await expect(edit).toContainText('Deleting removes the concept, its links and its edit history.');
    await edit.getByRole('button', { name: 'Confirm deletion' }).click();
    await expect(page).toHaveURL(/\/learn\?reach=all&view=list$/);
    await expect(page.getByRole('table', { name: /Concepts in this neighborhood/ }).getByRole('row')).toHaveCount(seed.north.concepts + 1);
  });

  test('returns a reviewed concept to draft when it is edited, and explains refusals', async ({ page }) => {
    const title = `${PREFIX} review reset`;
    await page.goto('/learn/concepts/new');
    await page.getByTestId('concept-form').getByLabel('Title').fill(title);
    await page.getByTestId('concept-form').getByRole('button', { name: 'Create concept' }).click();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    const conceptUrl = page.url();

    await page.goto('/learn/review');
    await page.getByRole('button', { name: `Mark as reviewed: ${title}` }).click();
    await page.getByRole('button', { name: 'Confirm review' }).click();
    await expect(page.getByRole('button', { name: `Reopen review: ${title}` })).toBeVisible();

    await page.goto(conceptUrl);
    await expect(page.getByTestId('concept-review')).toContainText('Reviewed by Dr. Alex Rivera (demo PI)');
    await expect(page.getByText('Saving a change returns it to draft so that it is reviewed again.')).toBeVisible();
    // A reviewed concept cannot be deleted, so the button is not offered.
    await expect(page.getByRole('button', { name: 'Delete concept' })).toHaveCount(0);
    await page.getByTestId('concept-form').getByLabel('Summary').fill('Now with a summary.');
    await page.getByTestId('concept-form').getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByTestId('concept-review')).toHaveText('Draft, not reviewed');

    // A link that would close a prerequisite loop is refused with an explanation.
    const links = page.getByTestId('link-editor');
    await links.getByLabel('Other concept').selectOption({ label: 'Density functional theory (DFT)' });
    await links.getByLabel('Reason for the link').fill('First direction.');
    await links.getByRole('button', { name: 'Add link' }).click();
    await expect(links).toContainText(`${title} requires Density functional theory (DFT)`);
    await links.getByLabel(title, { exact: true }).selectOption({ label: 'is required by' });
    await links.getByLabel('Other concept').selectOption({ label: 'Density functional theory (DFT)' });
    await links.getByLabel('Reason for the link').fill('Opposite direction.');
    await links.getByRole('button', { name: 'Add link' }).click();
    await expect(links.getByRole('status')).toHaveText('This link would close a prerequisite loop.');
  });

  test('has no serious automated accessibility violations on the authoring screens', async ({ page }) => {
    const check = async (label: string) => {
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${label}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`)).toEqual([]);
    };
    await page.goto('/learn/concepts/new');
    await check('new concept');
    await page.goto('/learn?reach=all&view=list');
    await page.getByRole('table', { name: /Concepts in this neighborhood/ }).getByRole('button', { name: 'Kinetic Monte Carlo (kMC)' }).click();
    await page.getByTestId('concept-detail').getByRole('link', { name: 'Edit concept and links' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Edit concept' })).toBeVisible();
    await page.getByRole('button', { name: /^Remove link:/ }).first().click();
    await check('concept page with a pending link removal');
  });
});

test('members can read a concept page but get no editing controls', async ({ page }) => {
  await signIn(page, demo.northStudent);
  await page.goto('/learn');
  await expect(page.getByRole('link', { name: 'Add a concept' })).toHaveCount(0);
  await page.goto('/learn/concepts/new');
  await expect(page.getByText('Only curators can add concepts')).toBeVisible();
  await expect(page.getByTestId('concept-form')).toHaveCount(0);

  await page.goto('/learn?reach=all&view=list');
  await page.getByRole('table', { name: /Concepts in this neighborhood/ }).getByRole('button', { name: 'Kinetic Monte Carlo (kMC)' }).click();
  await page.getByTestId('concept-detail').getByRole('link', { name: 'Open concept page' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Kinetic Monte Carlo (kMC)' })).toBeVisible();
  await expect(page.getByTestId('concept-form')).toHaveCount(0);
  await expect(page.getByTestId('link-editor')).toContainText('Kinetic Monte Carlo (kMC) requires Arrhenius rate expression');
  await expect(page.getByRole('button', { name: /Remove|Add link|Delete/ })).toHaveCount(0);
  await expect(page.getByTestId('concept-history')).toContainText('Version 1: Kinetic Monte Carlo (kMC)');
});
