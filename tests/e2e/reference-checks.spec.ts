import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { demo } from '../support/env';
import { seed } from '../support/seed-facts';
import { clearReferenceChecks, signIn } from './helpers';

test.describe('citation checks', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, demo.northPi);
    await clearReferenceChecks(page);
  });

  test.afterEach(async ({ page }) => {
    await clearReferenceChecks(page);
  });

  test('lets the PI confirm a citation and report a problem, and readers see both', async ({ page, browser }) => {
    await page.goto('/learn/lessons/dft-basics');
    const summary = page.getByTestId('citation-summary');
    await expect(summary).toContainText('0 of 4 citations confirmed against their source.');
    await expect(summary).toContainText('Confirm a citation only after comparing it with the source itself');

    const first = page.getByTestId('reference-hohenberg-kohn-1964');
    await expect(first).toContainText('Not yet checked against the source.');
    await first.getByRole('button', { name: 'Confirm citation 1' }).click();
    await expect(first).toContainText('Checked against the source by Dr. Alex Rivera (demo PI) on');
    await expect(summary).toContainText('1 of 4 citations confirmed');

    // A problem needs a description before it can be saved.
    const second = page.getByTestId('reference-kohn-sham-1965');
    await second.getByRole('button', { name: 'Report a problem with citation 2' }).click();
    const save = second.getByRole('button', { name: 'Save the problem' });
    await expect(save).toBeDisabled();
    await second.getByLabel('What is wrong with citation 2?').fill('The page range does not match the journal.');
    await save.click();
    await expect(second).toContainText('Problem reported by Dr. Alex Rivera (demo PI)');
    await expect(second).toContainText('The page range does not match the journal.');
    await expect(summary).toContainText('1 of 4 citations confirmed against their source, 1 with a reported problem.');

    // The lesson review form now reports the real state of the citations.
    await page.getByTestId('lesson-review').getByRole('button', { name: 'Mark as reviewed: DFT basics' }).click();
    await expect(page.getByTestId('lesson-review')).toContainText('2 of 4 citations in this lesson have not been checked against their source.');
    await expect(page.getByTestId('lesson-review')).toContainText('1 citation has a reported problem.');
    await page.getByTestId('lesson-review').getByRole('button', { name: 'Cancel' }).click();

    // A member sees the same states and the history, and has no controls.
    const other = await browser.newContext();
    const studentPage = await other.newPage();
    await signIn(studentPage, demo.northStudent);
    await studentPage.goto('/learn/lessons/dft-basics');
    await expect(studentPage.getByTestId('reference-hohenberg-kohn-1964')).toContainText('Checked against the source by Dr. Alex Rivera (demo PI)');
    await expect(studentPage.getByTestId('reference-kohn-sham-1965')).toContainText('The page range does not match the journal.');
    await expect(studentPage.getByTestId('reference-pbe-1996')).toContainText('Not yet checked against the source.');
    await expect(studentPage.getByRole('button', { name: /citation \d/ })).toHaveCount(0);
    await expect(studentPage.getByTestId('citation-summary')).not.toContainText('Confirm a citation only after');
    // The history is append-only, so it may also hold entries from earlier runs.
    await studentPage.getByTestId('citation-history').getByText(/Citation check history/).click();
    await expect(studentPage.getByTestId('citation-history')).toContainText('Citation 2: problem reported by Dr. Alex Rivera (demo PI), version 1');
    await studentPage.goto('/learn');
    await expect(studentPage.getByTestId('review-summary')).toContainText(`Citations confirmed against their source: 1 of ${seed.north.citations}.`);
    await other.close();

    // The PI clears the problem report; the citation is unchecked again.
    await second.getByRole('button', { name: 'Clear the check of citation 2' }).click();
    await expect(second).toContainText('Not yet checked against the source.');
    await expect(summary).toContainText('1 of 4 citations confirmed against their source.');
    await expect(second.getByRole('button', { name: 'Confirm citation 2' })).toBeVisible();

    await page.goto('/learn/review');
    await expect(page.getByTestId('review-count-citations')).toHaveText(`Citations confirmed against their source: 1 of ${seed.north.citations}.`);
    await expect(page.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'DFT basics', exact: true }) })).toContainText(
      'Citations: 1 of 4 confirmed',
    );
  });

  test('has no serious automated accessibility violations with checks and an open problem form', async ({ page }) => {
    await page.goto('/learn/lessons/arrhenius-rates');
    await page.getByRole('button', { name: 'Confirm citation 1' }).click();
    await expect(page.getByTestId('reference-arrhenius-1889')).toContainText('Checked against the source');
    await page.getByRole('button', { name: 'Report a problem with citation 2' }).click();
    // Confirming refreshes the page data; let that settle before the automated check.
    await expect(page).toHaveTitle(/Arrhenius/);
    await page.waitForLoadState('networkidle');
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`)).toEqual([]);
  });
});

test('guests see the state of a citation but not who checked it, and cannot check', async ({ page, browser }) => {
  const piContext = await browser.newContext();
  const piPage = await piContext.newPage();
  await signIn(piPage, demo.northPi);
  await clearReferenceChecks(piPage);
  await piPage.goto('/learn/lessons/python-and-linux-first-steps');
  await piPage.getByRole('button', { name: 'Confirm citation 1' }).click();
  await expect(piPage.getByTestId('reference-python-tutorial')).toContainText('Checked against the source by Dr. Alex Rivera (demo PI)');

  try {
    await signIn(page, demo.visitor);
    await page.getByRole('button', { name: /Switch workspace/ }).click();
    await page.getByRole('button', { name: /Northfield Computational Materials Lab/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Northfield');
    await page.goto('/learn/lessons/python-and-linux-first-steps');
    const reference = page.getByTestId('reference-python-tutorial');
    await expect(reference).toContainText('Checked against the source on');
    await expect(reference).not.toContainText('Alex Rivera');
    await expect(page.getByRole('button', { name: /citation \d/ })).toHaveCount(0);
  } finally {
    await clearReferenceChecks(piPage);
    await piContext.close();
  }
});
