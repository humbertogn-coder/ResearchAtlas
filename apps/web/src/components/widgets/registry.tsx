'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';

const loading = () => (
  <p role="status" className="py-8 text-center text-sm text-muted">
    Loading the interactive example…
  </p>
);

/** Widgets a lesson can reference through lessons.widget_key. */
const widgets: Record<string, { title: string; Component: ComponentType }> = {
  'arrhenius-rate': {
    title: 'Arrhenius rate calculator',
    Component: dynamic(() => import('./arrhenius-widget').then((m) => m.ArrheniusWidget), { ssr: false, loading }),
  },
  'kmc-event-selection': {
    title: 'kMC event selection, step by step',
    Component: dynamic(() => import('./kmc-widget').then((m) => m.KmcWidget), { ssr: false, loading }),
  },
};

export function LessonWidget({ widgetKey }: { widgetKey: string }) {
  const widget = widgets[widgetKey];
  if (!widget) {
    return (
      <p className="rounded-md border border-warn bg-warn-soft px-3 py-2 text-sm text-warn">
        This lesson refers to an interactive example ({widgetKey}) that this version of the app does not include.
      </p>
    );
  }
  const { title, Component } = widget;
  return (
    <section aria-labelledby={`widget-${widgetKey}`} className="panel p-5" data-testid={`widget-${widgetKey}`}>
      <h3 id={`widget-${widgetKey}`} className="text-lg font-semibold">
        {title}
      </h3>
      <div className="mt-4">
        <Component />
      </div>
    </section>
  );
}
