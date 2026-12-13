import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { demo } from '../support/env';
import { signIn } from './helpers';

const PREFIX = 'E2E test lesson';

/** Delete lessons left behind by these tests, through the API. The page must be signed in as a curator and reviewer. */
async function sweep(page: Page): Promise<void> {
  const origin = new URL(page.url()).origin;
  const response = await page.request.get('/api/v1/lessons');
  if (!response.ok()) return;
  for (const lesson of (await response.json()).lessons as { id: string; title: string; reviewStatus: string }[]) {
    if (!lesson.title.startsWith(PREFIX)) continue;
    if (lesson.reviewStatus === 'reviewed') {
      await page.request.post('/api/v1/reviews', { data: { targetType: 'lesson', targetId: lesson.id, decision: 'reopened' }, headers: { origin } });
    }
    await page.request.delete(`/api/v1/lessons/${lesson.id}`, { headers: { origin } });
  }
}

test.describe('writing lessons', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, demo.northPi);
    await sweep(page);
  });

  test.afterEach(async ({ page }) => {
    await sweep(page);
  });

  test('lets the PI write a lesson, publish a second version and delete it', async ({ page }) => {
    const title = `${PREFIX} umbrella sampling`;
    await page.goto('/learn?reach=all&view=list');
    await page.getByRole('table', { name: /Concepts in this neighborhood/ }).getByRole('button', { name: 'Free energy and enhanced sampling' }).click();
    await page.getByTestId('concept-detail').getByRole('link', { name: 'Edit concept and links' }).click();
    await page.getByRole('link', { name: 'Add a lesson for this concept' }).click();
    await expect(page.getByText('This lesson will teach Free energy and enhanced sampling.')).toBeVisible();

    const form = page.getByTestId('lesson-form');
    await form.getByLabel('Title').fill(title);
    await form.getByLabel('Summary').fill('Bias a simulation along a coordinate and recover the free energy.');
    await form.getByLabel('Estimated minutes').fill('15');
    await form.getByLabel('Content license').fill('Test content written for an automated test.');
    // The concept is not shared with guests, so the lesson cannot be either.
    await expect(form.getByLabel(/Share with guests/)).toBeDisabled();
    await form.getByLabel('After this lesson you can').fill('- Explain why a bias is needed.\n- Name the quantity that is recovered.');
    await form.getByLabel('Assumptions in this lesson').fill('Synthetic content written by a test.');
    await form.getByLabel('Concept', { exact: true }).fill('Rare events are **rarely sampled**.');
    await form.getByLabel('Theory', { exact: true }).fill('A harmonic bias keeps the system near a chosen value.');
    await form.getByLabel('Code', { exact: true }).fill('```python\nprint("windows")\n```');
    await form.getByLabel('Example', { exact: true }).fill('Twenty windows along one coordinate.');
    await form.getByRole('button', { name: 'Add a reference' }).click();
    await form.getByLabel('Citation 1', { exact: true }).fill('Tester, A. (2026). A placeholder citation written by a test.');
    await form.getByLabel('DOI of citation 1 (optional)').fill('10.1234/placeholder.2026');
    await form.getByRole('button', { name: 'Create lesson' }).click();

    // The lesson opens as a draft, version 1, with its citation unchecked.
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page.getByTestId('review-banner')).toContainText('Draft, not reviewed');
    await expect(page.getByText('Explain why a bias is needed.')).toBeVisible();
    await expect(page.locator('strong', { hasText: 'rarely sampled' })).toBeVisible();
    await expect(page.getByText('print("windows")')).toBeVisible();
    await expect(page.getByTestId('lesson-versions')).toContainText('Version 1 (current), by Dr. Alex Rivera (demo PI)');
    const reference = page.getByTestId('reference-tester-2026');
    await expect(reference).toContainText('doi:10.1234/placeholder.2026');
    await expect(reference).toContainText('Not yet checked against the source.');

    // Check the citation and review version 1.
    await reference.getByRole('button', { name: 'Confirm citation 1' }).click();
    await expect(reference).toContainText('Checked against the source by Dr. Alex Rivera (demo PI)');
    await page.getByTestId('lesson-review').getByRole('button', { name: `Mark as reviewed: ${title}` }).click();
    await page.getByTestId('lesson-review').getByRole('button', { name: 'Confirm review' }).click();
    await expect(page.getByTestId('review-banner')).toContainText('The review covers version 1');

    // Publish version 2: draft again, citation unchecked again, version 1 kept.
    await page.getByTestId('lesson-versions').getByRole('link', { name: 'Edit lesson' }).click();
    const edit = page.getByTestId('lesson-form');
    await expect(edit).toContainText('Publishing creates version 2. It starts as a draft and its citations start unchecked');
    await expect(edit.getByRole('button', { name: 'Delete lesson' })).toHaveCount(0);
    await edit.getByLabel('Theory', { exact: true }).fill('A harmonic bias keeps the system near a chosen value. Windows must overlap.');
    await edit.getByLabel('What changed in this version (optional)').fill('Added the overlap requirement.');
    await edit.getByRole('button', { name: 'Publish version 2' }).click();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page.getByText('Windows must overlap.')).toBeVisible();
    await expect(page.getByTestId('review-banner')).toContainText('Draft, not reviewed');
    await expect(page.getByTestId('lesson-versions')).toContainText('Version 2 (current)');
    await expect(page.getByTestId('lesson-versions')).toContainText('Note: Added the overlap requirement.');
    await expect(page.getByTestId('reference-tester-2026')).toContainText('Not yet checked against the source.');
    await expect(page.getByTestId('citation-history')).toContainText('Citation 1: confirmed by Dr. Alex Rivera (demo PI), version 1');

    // Publishing without changes creates nothing; a draft lesson can be deleted.
    await page.getByTestId('lesson-versions').getByRole('link', { name: 'Edit lesson' }).click();
    await page.getByTestId('lesson-form').getByRole('button', { name: 'Publish version 3' }).click();
    await expect(page.getByTestId('lesson-form').getByRole('status')).toHaveText('Nothing changed, so no new version was published.');
    await page.getByTestId('lesson-form').getByRole('button', { name: 'Delete lesson' }).click();
    await page.getByTestId('lesson-form').getByRole('button', { name: 'Confirm deletion' }).click();
    await expect(page).toHaveURL(/\/learn$/);
    await expect(page.getByRole('link', { name: title })).toHaveCount(0);
  });

  test('shows the database’s refusal when a second editor publishes first', async ({ page, browser }) => {
    const title = `${PREFIX} concurrent edit`;
    const origin = new URL(page.url()).origin;
    const graph = await (await page.request.get('/api/v1/graph/neighborhood')).json();
    const conceptId = graph.nodes.find((n: { slug: string }) => n.slug === 'multiscale-modeling').id;
    const fields = {
      title,
      summary: '',
      level: 'introductory',
      estimatedMinutes: 5,
      license: 'Test content.',
      body: { objectives: ['Test.'], assumptions: [], concept: 'c', theory: 't', code: 'k', example: 'e', references: [] },
    };
    const created = await (await page.request.post('/api/v1/lessons', { data: { ...fields, conceptId }, headers: { origin } })).json();

    await page.goto(`/learn/lessons/${created.lesson.slug}/edit`);
    await expect(page.getByTestId('lesson-form').getByLabel('Title')).toHaveValue(title);
    // Someone else publishes version 2 while this form is open.
    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await signIn(otherPage, demo.northPi);
    await otherPage.request.put(`/api/v1/lessons/${created.lesson.id}`, {
      data: { ...fields, summary: 'Changed elsewhere.', expectedVersion: 1 },
      headers: { origin },
    });
    await other.close();

    await page.getByTestId('lesson-form').getByLabel('Summary').fill('My change.');
    await page.getByTestId('lesson-form').getByRole('button', { name: 'Publish version 2' }).click();
    await expect(page.getByTestId('lesson-form').getByRole('status')).toHaveText(
      'The lesson was changed by someone else (version 2 is current).',
    );
  });

  test('has no serious automated accessibility violations on the lesson form', async ({ page }) => {
    await page.goto('/learn/lessons/dft-basics/edit');
    await expect(page.getByTestId('lesson-form').getByLabel('Title')).toHaveValue('DFT basics');
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`)).toEqual([]);
  });
});

test('members get no lesson editing controls', async ({ page }) => {
  await signIn(page, demo.northStudent);
  await page.goto('/learn/lessons/dft-basics');
  await expect(page.getByTestId('lesson-versions')).toContainText('Version 1 (current)');
  await expect(page.getByRole('link', { name: 'Edit lesson' })).toHaveCount(0);
  await page.goto('/learn/lessons/dft-basics/edit');
  await expect(page.getByText('Only curators can edit lessons')).toBeVisible();
  await expect(page.getByTestId('lesson-form')).toHaveCount(0);
  expect((await page.goto('/learn/lessons/md-time-step/edit'))?.status()).toBe(404);
});
