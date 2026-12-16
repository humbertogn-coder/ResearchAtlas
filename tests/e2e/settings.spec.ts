import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { demo } from '../support/env';
import { signIn } from './helpers';

const STUDENT = 'Sam Okafor (demo student)';

/** Put the demo student's rights back. The page must be signed in as the PI. */
async function resetRights(page: Page): Promise<void> {
  const origin = new URL(page.url()).origin;
  const members = (await (await page.request.get('/api/v1/members')).json()).members as { userId: string; displayName: string }[];
  const student = members.find((m) => m.displayName === STUDENT)!;
  await page.request.put(`/api/v1/members/${student.userId}/rights`, { data: { canReview: false, canCurate: false }, headers: { origin } });
}

test.describe('designating reviewers and curators', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, demo.northPi);
    await resetRights(page);
  });

  test.afterEach(async ({ page }) => {
    await resetRights(page);
  });

  test('lets the PI make a member a curator, and the member gets the editing controls', async ({ page, browser }) => {
    await page.getByRole('navigation', { name: 'Modules' }).getByRole('link', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    const table = page.getByRole('table', { name: /Members of Northfield/ });
    // Demo names end in "(demo …)"; a local database may also list local accounts (ADR 0017).
    await expect(table.getByRole('row').filter({ hasText: '(demo' })).toHaveCount(4);
    await expect(table.getByRole('row', { name: /Dr\. Alex Rivera/ })).toContainText('Reviews and curates by role');
    await expect(table.getByRole('row', { name: /Jamie Chen/ })).toContainText('Guests cannot review or curate');

    await table.getByRole('checkbox', { name: `${STUDENT} curates content` }).check();
    await expect(table.getByText(`${STUDENT} can now write and edit content.`)).toBeVisible();
    await page.reload();
    await expect(table.getByRole('checkbox', { name: `${STUDENT} curates content` })).toBeChecked();
    await expect(table.getByRole('checkbox', { name: `${STUDENT} reviews content` })).not.toBeChecked();

    const studentContext = await browser.newContext();
    const studentPage = await studentContext.newPage();
    await signIn(studentPage, demo.northStudent);
    await studentPage.goto('/learn/lessons/arrhenius-rates');
    await expect(studentPage.getByRole('link', { name: 'Edit lesson' })).toBeVisible();
    // The student sees the list but cannot change it.
    await studentPage.goto('/settings');
    const studentTable = studentPage.getByRole('table', { name: /Members of Northfield/ });
    await expect(studentTable.getByRole('row', { name: new RegExp('Sam Okafor') })).toContainText('Curates');
    await expect(studentTable.getByRole('checkbox')).toHaveCount(0);

    await table.getByRole('checkbox', { name: `${STUDENT} curates content` }).uncheck();
    await expect(table.getByText(`${STUDENT} no longer writes or edits content.`)).toBeVisible();
    await studentPage.goto('/learn/lessons/arrhenius-rates');
    await expect(studentPage.getByRole('link', { name: 'Edit lesson' })).toHaveCount(0);
    await studentContext.close();
  });

  test('has no serious automated accessibility violations on the settings screen', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByRole('table', { name: /Members of Northfield/ })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });
});

test('guests do not see the member list', async ({ page }) => {
  await signIn(page, demo.visitor);
  // The account belongs to two workspaces; use the one where it is a guest.
  await page.getByRole('button', { name: /Switch workspace/ }).click();
  await page.getByRole('button', { name: /Northfield Computational Materials Lab/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Northfield');
  await page.goto('/settings');
  await expect(page.getByText('The member list is visible to members of the workspace')).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
});
