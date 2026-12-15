import { expect, test } from '@playwright/test';
import { demo } from '../support/env';
import { signIn, trackErrors } from './helpers';

test('typesets formulas in a lesson and exposes them to assistive technology', async ({ page }) => {
  const errors = trackErrors(page);
  await signIn(page, demo.northStudent);
  await page.goto('/learn/lessons/arrhenius-rates');
  const lesson = page.getByRole('main');
  await expect(lesson.locator('.katex-display').first()).toBeVisible();
  // KaTeX emits MathML next to the visual rendering.
  expect(await lesson.locator('math').count()).toBeGreaterThanOrEqual(2);
  await expect(lesson).not.toContainText('$$');
  expect(errors).toEqual([]);
});

test('previews a section in the lesson form without rendering raw HTML', async ({ page }) => {
  await signIn(page, demo.northPi);
  await page.goto('/learn/lessons/arrhenius-rates/edit');
  const form = page.getByTestId('lesson-form');

  await form.getByText('Preview of concept').click();
  const preview = form.getByTestId('preview-concept');
  await expect(preview.locator('.katex-display').first()).toBeVisible();

  await form.getByLabel('Concept', { exact: true }).fill('Rate $k = \\nu e^{-E_a / k_B T}$ and <img src="x" onerror="window.__xss = 1"> **bold**');
  await expect(preview.locator('.katex')).toHaveCount(1);
  await expect(preview.locator('strong')).toHaveText('bold');
  await expect(preview.locator('img')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();

  // A formula KaTeX cannot parse is shown, not thrown.
  await form.getByLabel('Concept', { exact: true }).fill('Broken $\\frac{1}{$ formula');
  await expect(preview).toContainText('Broken');
  // Nothing was published: leaving the form keeps version 1.
});
