import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { demo } from '../support/env';
import { signIn } from './helpers';

const PREFIX = 'E2E test path';

/** Delete paths left behind by these tests, through the API. The page must be signed in as a curator. */
async function sweep(page: Page): Promise<void> {
  const origin = new URL(page.url()).origin;
  const response = await page.request.get('/api/v1/learning-paths');
  if (!response.ok()) return;
  for (const path of (await response.json()).paths as { id: string; title: string }[]) {
    if (path.title.startsWith(PREFIX)) await page.request.delete(`/api/v1/learning-paths/${path.id}`, { headers: { origin } });
  }
}

test.describe('editing learning paths', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, demo.northPi);
    await sweep(page);
  });

  test.afterEach(async ({ page }) => {
    await sweep(page);
  });

  test('lets the PI build a path, reorder it with the keyboard-operable buttons and delete it', async ({ page }) => {
    const title = `${PREFIX} from barriers to rates`;
    await page.goto('/learn');
    await page.getByRole('link', { name: 'New learning path' }).click();
    const form = page.getByTestId('path-form');
    await expect(form.getByRole('button', { name: 'Create learning path' })).toBeDisabled();

    await form.getByLabel('Title').fill(title);
    await form.getByLabel('Description').fill('For a new student who will compute migration barriers.');
    await form.getByLabel('Lesson to add').selectOption({ label: 'DFT basics' });
    await form.getByRole('button', { name: 'Add step' }).click();
    await form.getByLabel('Lesson to add').selectOption({ label: 'Arrhenius rates' });
    await form.getByRole('button', { name: 'Add step' }).click();
    await form.getByLabel('Note for Arrhenius rates (optional)').fill('Read this before computing any barrier.');
    await form.getByRole('button', { name: 'Move up: Arrhenius rates' }).click();
    await expect(form.getByTestId('path-steps').getByRole('listitem').first()).toContainText('Step 1. Arrhenius rates');
    await form.getByRole('button', { name: 'Create learning path' }).click();

    await expect(page).toHaveURL(/\/learn$/);
    const section = page.getByRole('region', { name: title });
    await expect(section.getByRole('listitem')).toHaveCount(2);
    await expect(section.getByRole('listitem').first()).toContainText('Arrhenius rates');
    await expect(section.getByText('Read this before computing any barrier.')).toBeVisible();

    await page.getByRole('link', { name: `Edit learning path: ${title}` }).click();
    const edit = page.getByTestId('path-form');
    await edit.getByRole('button', { name: 'Remove: DFT basics' }).click();
    await edit.getByRole('button', { name: 'Save learning path' }).click();
    await expect(page).toHaveURL(/\/learn$/);
    await expect(page.getByRole('region', { name: title }).getByRole('listitem')).toHaveCount(1);

    await page.getByRole('link', { name: `Edit learning path: ${title}` }).click();
    await page.getByRole('button', { name: 'Delete learning path' }).click();
    await page.getByRole('button', { name: 'Confirm deletion' }).click();
    await expect(page).toHaveURL(/\/learn$/);
    await expect(page.getByRole('heading', { name: title })).toHaveCount(0);
  });

  test('warns before sharing a path with guests when a lesson is not shared with them', async ({ page }) => {
    await page.goto('/learn/paths/new');
    const form = page.getByTestId('path-form');
    await form.getByLabel('Title').fill(`${PREFIX} guests`);
    await form.getByLabel('Lesson to add').selectOption({ label: 'DFT basics' });
    await form.getByRole('button', { name: 'Add step' }).click();
    await form.getByLabel('Share with guests of the workspace').check();
    await expect(form.getByText('Not shared with guests: DFT basics.')).toBeVisible();
    await form.getByRole('button', { name: 'Create learning path' }).click();
    await expect(form.getByText(/can only contain lessons shared with guests/)).toBeVisible();
  });

  test('has no serious automated accessibility violations on the path form', async ({ page }) => {
    await page.goto('/learn');
    await page.getByRole('link', { name: /^Edit learning path:/ }).first().click();
    await expect(page.getByTestId('path-form')).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });
});

test('members see learning paths but get no editing controls', async ({ page }) => {
  await signIn(page, demo.northStudent);
  await page.goto('/learn');
  await expect(page.getByRole('link', { name: /^Edit learning path:/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'New learning path' })).toHaveCount(0);
  await page.goto('/learn/paths/new');
  await expect(page.getByText('Only curators can add learning paths')).toBeVisible();
  await expect(page.getByTestId('path-form')).toHaveCount(0);
});
