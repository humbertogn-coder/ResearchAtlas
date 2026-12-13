// Minimal typing for the Plotly bundle used by the lesson widgets.
declare module 'plotly.js-basic-dist-min' {
  export function react(
    element: HTMLElement,
    data: Record<string, unknown>[],
    layout?: Record<string, unknown>,
    config?: Record<string, unknown>,
  ): Promise<unknown>;
  export function purge(element: HTMLElement): void;
}
