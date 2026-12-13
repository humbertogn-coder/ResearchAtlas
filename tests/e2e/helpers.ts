import { expect, type Page } from '@playwright/test';
import { demoPassword } from '../support/env';

export async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(demoPassword());
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation', { name: 'Modules' })).toBeVisible();
}

/** Put a demo account's lesson progress back to "not started" through the API. */
export async function clearProgress(page: Page): Promise<void> {
  const origin = new URL(page.url()).origin;
  const lessons = await page.request.get('/api/v1/lessons');
  if (!lessons.ok()) return;
  for (const lesson of (await lessons.json()).lessons as { id: string; progress: string }[]) {
    if (lesson.progress === 'not_started') continue;
    await page.request.put(`/api/v1/lessons/${lesson.id}/progress`, {
      data: { status: 'not_started' },
      headers: { origin },
    });
  }
}

/** Collects browser console errors and uncaught exceptions for a page. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(`uncaught: ${error.message}`));
  return errors;
}
