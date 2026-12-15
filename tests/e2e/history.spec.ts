import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { demo } from '../support/env';
import { seed } from '../support/seed-facts';
import { signIn, trackErrors } from './helpers';

const p = seed.north.publications;

test.describe('publication history', () => {
  test('shows the catalog with what it holds and counts each work once', async ({ page }) => {
    const errors = trackErrors(page);
    await signIn(page, demo.northStudent);
    await page.getByRole('navigation', { name: 'Modules' }).getByRole('link', { name: 'History' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
    await expect(page.getByText('Every record below is invented')).toBeVisible();
    await expect(page.getByTestId('catalog-coverage')).toContainText(`${p.records} records describing ${p.works} works.`);
    await expect(page.getByTestId('catalog-coverage')).toContainText('2 records are earlier versions of a published work');
    await expect(page.getByText('an author list is not a member list')).toBeVisible();

    const perYear = page.getByRole('table', { name: /Number of works per year/ });
    await expect(perYear.getByRole('row')).toHaveCount(p.lastYear - p.firstYear + 1 + 1);
    await expect(perYear.getByRole('row', { name: /^2018/ })).toContainText('0');
    await expect(perYear.getByRole('row', { name: /^2022/ })).toContainText('3');

    const catalog = page.getByRole('table', { name: /Publications of Northfield/ });
    await expect(catalog.getByRole('row')).toHaveCount(p.records + 1);
    await expect(catalog.getByText('Not verified')).toHaveCount(p.unverified);
    expect(errors).toEqual([]);
  });

  test('links a preprint to its published version and states that nothing was extracted', async ({ page }) => {
    await signIn(page, demo.northStudent);
    await page.goto('/history');
    const catalog = page.getByRole('table', { name: /Publications of Northfield/ });
    await catalog.getByRole('row', { name: /18 November 2022/ }).getByRole('link').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Machine-learned interatomic potential for a sulfurized polymer cathode');
    await expect(page.getByText('This is an earlier version of')).toBeVisible();
    await expect(page.getByTestId('publication-authors').getByRole('listitem')).toHaveCount(3);
    await expect(page.getByText('Synthetic identifier; it does not resolve to an article.')).toBeVisible();
    await expect(page.getByRole('link', { name: /^10\.5555/ })).toHaveCount(0);
    await expect(page.getByText('No full text has been read')).toBeVisible();

    await page.getByRole('link', { name: 'Machine-learned interatomic potential for a sulfurized polymer cathode' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Earlier versions' })).toBeVisible();
    await expect(page.getByText('Journal article, 27 April 2023')).toBeVisible();
  });

  test('keeps the catalog of one workspace away from another and from guests', async ({ page, browser }) => {
    await signIn(page, demo.northStudent);
    await page.goto('/history');
    const href = await page.getByRole('table', { name: /Publications of Northfield/ }).getByRole('link').first().getAttribute('href');

    const other = await browser.newContext();
    const harbor = await other.newPage();
    await signIn(harbor, demo.harborPi);
    expect((await harbor.goto(href!))?.status()).toBe(404);
    await harbor.goto('/history');
    await expect(harbor.getByRole('table', { name: /Publications of Harbor/ }).getByRole('row')).toHaveCount(4);
    await other.close();

    const guestContext = await browser.newContext();
    const guest = await guestContext.newPage();
    await signIn(guest, demo.visitor);
    await guest.getByRole('button', { name: /Switch workspace/ }).click();
    await guest.getByRole('button', { name: /Northfield Computational Materials Lab/ }).click();
    await expect(guest.getByRole('heading', { level: 1 })).toContainText('Northfield');
    await guest.goto('/history');
    await expect(guest.getByText('No publications are shared with guests')).toBeVisible();
    await expect(guest.getByRole('table')).toHaveCount(0);
    expect((await guest.goto(href!))?.status()).toBe(404);
    await guestContext.close();
  });

  test('has no serious automated accessibility violations on the history screens', async ({ page }) => {
    await signIn(page, demo.northStudent);
    for (const path of ['/history']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} ${v.nodes[0]?.target}`)).toEqual([]);
    }
    await page.getByRole('table', { name: /Publications of Northfield/ }).getByRole('link').first().click();
    await expect(page.getByRole('heading', { level: 2, name: 'Authors' })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} ${v.nodes[0]?.target}`)).toEqual([]);
  });
});
