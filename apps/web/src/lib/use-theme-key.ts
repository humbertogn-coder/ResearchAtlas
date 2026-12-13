'use client';

import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', onChange);
  window.addEventListener('ra-theme-change', onChange);
  return () => {
    media.removeEventListener('change', onChange);
    window.removeEventListener('ra-theme-change', onChange);
  };
}

function snapshot(): string {
  const chosen = document.documentElement.dataset.theme;
  return chosen ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}

/** 'light' or 'dark'; changes when the user or the system switches theme. Canvas-based views re-read their colors on change. */
export function useThemeKey(): string {
  return useSyncExternalStore(subscribe, snapshot, () => 'light');
}

/** Resolve design tokens (CSS custom properties) to concrete colors for canvas libraries. */
export function readTokens<T extends string>(names: readonly T[]): Record<T, string> {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(`--${name}`).trim()])) as Record<T, string>;
}
