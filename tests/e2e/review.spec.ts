import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { demo } from '../support/env';
import { northReviewable, seed } from '../support/seed-facts';
import { signIn } from './helpers';

/** Reopen everything the demo PI has reviewed, through the API, so tests start and end with draft content. */
async function reopenEverything(page: Page): Promise<void> {
  const origin = new URL(page.url()).origin;
  const response = await page.request.get('/api/v1/reviews/queue');
  if (!response.ok()) return;
  const { queue } = await response.json();
  for (const item of [...queue.lessons, ...queue.concepts, ...queue.links]) {
    if (item.reviewStatus !== 'reviewed') continue;
    await page.request.post('/api/v1/reviews', {
      data: { targetType: item.targetType, targetId: item.id, decision: 'reopened', note: 'Test cleanup.' },
      headers: { origin },
    });
  }
}

test.describe('content review', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, demo.northPi);
    await reopenEverything(page);
  });

  test.afterEach(async ({ page }) => {
    await reopenEverything(page);
  });

  test('lets the PI review a lesson from the queue, and readers see who reviewed it', async ({ page, browser }) => {
    await page.goto('/');
    const needed = page.getByTestId('reviews-needed');
    await expect(needed).toContainText(`${northReviewable} records are waiting for review`);
    await needed.getByRole('link', { name: 'Open the review queue' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Review queue' })).toBeVisible();
    await expect(page.getByTestId('review-count-lessons')).toHaveText(`0 of ${seed.north.lessons} reviewed`);

    await page.getByRole('button', { name: 'Mark as reviewed: Arrhenius rates' }).click();
    await page.getByLabel('Note for the review history (optional)').fill('Worked example recomputed.');
    await page.getByRole('button', { name: 'Confirm review' }).click();
    await expect(page.getByTestId('review-count-lessons')).toHaveText(`1 of ${seed.north.lessons} reviewed`);
    const row = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Arrhenius rates', exact: true }) });
    await expect(row).toContainText('Reviewed by Dr. Alex Rivera (demo PI)');
    await expect(row.getByRole('button', { name: 'Reopen review: Arrhenius rates' })).toBeVisible();

    // A member reads the lesson: reviewed banner, history with the note, and no review controls.
    const other = await browser.newContext();
    const studentPage = await other.newPage();
    await signIn(studentPage, demo.northStudent);
    await studentPage.goto('/learn/lessons/arrhenius-rates');
    await expect(studentPage.getByTestId('review-banner')).toContainText('Reviewed by Dr. Alex Rivera (demo PI)');
    await expect(studentPage.getByTestId('review-banner')).toContainText('The review covers version 1');
    const review = studentPage.getByTestId('lesson-review');
    await expect(review.getByRole('button')).toHaveCount(0);
    await review.getByText(/Review history/).click();
    await expect(review).toContainText('Note: Worked example recomputed.');
    await expect(review).toContainText('The reviewer also authored this lesson.');
    // References are still individually unverified, and the page keeps saying so.
    await expect(studentPage.getByText('Not yet checked against the source.').first()).toBeVisible();

    await studentPage.goto('/learn');
    await expect(studentPage.getByTestId('review-summary')).toContainText(`1 of ${seed.north.lessons} lessons`);
    await expect(studentPage.getByRole('link', { name: 'Open the review queue' })).toHaveCount(0);
    await studentPage.goto('/learn/review');
    await expect(studentPage.getByText('Only reviewers can use this page')).toBeVisible();
    await expect(studentPage.getByRole('button', { name: /Mark as reviewed/ })).toHaveCount(0);
    await other.close();

    // The PI reopens the review from the lesson page.
    await page.goto('/learn/lessons/arrhenius-rates');
    const piReview = page.getByTestId('lesson-review');
    await piReview.getByRole('button', { name: 'Reopen review: Arrhenius rates' }).click();
    await piReview.getByLabel('Reason for reopening (optional)').fill('Found a typo.');
    await piReview.getByRole('button', { name: 'Confirm reopening' }).click();
    await expect(page.getByTestId('review-banner')).toContainText('Draft, not reviewed');
    await expect(piReview.getByRole('button', { name: 'Mark as reviewed: Arrhenius rates' })).toBeVisible();
  });

  test('warns about unchecked citations before a lesson is approved', async ({ page }) => {
    await page.goto('/learn/lessons/dft-basics');
    const review = page.getByTestId('lesson-review');
    await review.getByRole('button', { name: 'Mark as reviewed: DFT basics' }).click();
    await expect(review).toContainText('4 of 4 citations in this lesson have not been checked against their source.');
    await review.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByTestId('review-banner')).toContainText('Draft, not reviewed');
  });

  test('shows a reviewed concept with its reviewer in the concept list', async ({ page }) => {
    await page.goto('/learn/review');
    await page.getByRole('button', { name: 'Mark as reviewed: Chemical kinetics' }).click();
    await page.getByRole('button', { name: 'Confirm review' }).click();
    await expect(page.getByTestId('review-count-concepts')).toHaveText(`1 of ${seed.north.concepts} reviewed`);

    await page.goto('/learn?reach=all&view=list');
    await page.getByRole('table', { name: /Concepts in this neighborhood/ }).getByRole('button', { name: 'Chemical kinetics' }).click();
    const detail = page.getByTestId('concept-detail');
    await expect(detail).toContainText('Reviewed by Dr. Alex Rivera (demo PI)');
    await page.getByRole('table', { name: /Concepts in this neighborhood/ }).getByRole('button', { name: 'Transition state theory' }).click();
    await expect(detail).toContainText('Draft, not reviewed');
  });

  test('has no serious automated accessibility violations on the review screens', async ({ page }) => {
    const check = async (label: string) => {
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${label}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`)).toEqual([]);
    };
    await page.goto('/learn/review');
    await page.getByRole('button', { name: 'Mark as reviewed: DFT basics' }).click();
    await check('review queue with an open form');
    await page.getByRole('button', { name: 'Confirm review' }).click();
    await expect(page.getByTestId('review-count-lessons')).toHaveText(`1 of ${seed.north.lessons} reviewed`);
    await page.goto('/learn/lessons/dft-basics');
    await check('reviewed lesson');
  });
});

test('guests see the review status but neither the reviewer nor the history', async ({ page, browser }) => {
  const piContext = await browser.newContext();
  const piPage = await piContext.newPage();
  await signIn(piPage, demo.northPi);
  await reopenEverything(piPage);
  await piPage.goto('/learn/lessons/python-and-linux-first-steps');
  await piPage.getByRole('button', { name: /Mark as reviewed/ }).click();
  await piPage.getByRole('button', { name: 'Confirm review' }).click();
  await expect(piPage.getByTestId('review-banner')).toContainText('Reviewed by Dr. Alex Rivera (demo PI)');

  try {
    await signIn(page, demo.visitor);
    await page.getByRole('button', { name: /Switch workspace/ }).click();
    await page.getByRole('button', { name: /Northfield Computational Materials Lab/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Northfield');
    await page.goto('/learn/lessons/python-and-linux-first-steps');
    const banner = page.getByTestId('review-banner');
    await expect(banner).toContainText('Reviewed on');
    await expect(banner).not.toContainText('Alex Rivera');
    await expect(page.getByTestId('lesson-review')).toHaveCount(0);
  } finally {
    await reopenEverything(piPage);
    await piContext.close();
  }
});
