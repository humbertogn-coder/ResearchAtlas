'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import type { Lang } from '@research-atlas/domain';
import { uiText } from '@/lib/ui-text';
import type { FigureProps, FigureVariant } from './figure-kit';
import type { FigureKey } from './keys';

function Loading() {
  return (
    <p role="status" className="py-8 text-center text-sm text-muted">
      {typeof document !== 'undefined' && document.documentElement.lang === 'es' ? uiText.es.widget.loading : uiText.en.widget.loading}
    </p>
  );
}
const loading = () => <Loading />;

type Figure = ComponentType<FigureProps>;
const load = (loader: () => Promise<Figure>) => dynamic(loader, { ssr: false, loading });

const Solvation = load(() => import('./figures/solvation').then((m) => m.SolvationFigure));
const Reduction = load(() => import('./figures/reduction').then((m) => m.ReductionFigure));
const Sei = load(() => import('./figures/sei').then((m) => m.SeiFigure));
const Deposition = load(() => import('./figures/deposition').then((m) => m.DepositionFigure));
const Polysulfide = load(() => import('./figures/polysulfide').then((m) => m.PolysulfideFigure));
const MdLoop = load(() => import('./figures/md-loop').then((m) => m.MdLoopFigure));
const FreeEnergy = load(() => import('./figures/free-energy').then((m) => m.FreeEnergyFigure));
const Spectrum = load(() => import('./figures/spectrum').then((m) => m.SpectrumFigure));
const Oer = load(() => import('./figures/oer').then((m) => m.OerFigure));
const Marcus = load(() => import('./figures/marcus').then((m) => m.MarcusFigure));
const InterfaceCell = load(() => import('./figures/interface-cell').then((m) => m.InterfaceCellFigure));
const Arrhenius = dynamic(() => import('./arrhenius-widget').then((m) => m.ArrheniusWidget), { ssr: false, loading });
const Kmc = dynamic(() => import('./kmc-widget').then((m) => m.KmcWidget), { ssr: false, loading });

interface Entry {
  title: Record<Lang, string>;
  render: (lang: Lang) => React.ReactNode;
}

const figure = (Component: Figure, variant: FigureVariant, title: Record<Lang, string>): Entry => ({
  title,
  render: (lang) => <Component lang={lang} variant={variant} />,
});

/**
 * Interactive figures a lesson can show: inline, with a line {{widget:key}} in
 * any section, or as its "Try it" example through lessons.widget_key. Each
 * figure has a "concept" form (animated, for basic lessons) and a "lab" form
 * (sliders and plots, for intermediate lessons).
 */
const widgets: Record<FigureKey, Entry> = {
  'arrhenius-rate': { title: { en: 'Arrhenius rate calculator', es: 'Calculadora de la ley de Arrhenius' }, render: () => <Arrhenius /> },
  'kmc-event-selection': { title: { en: 'kMC event selection, step by step', es: 'Selección de eventos en kMC, paso a paso' }, render: () => <Kmc /> },
  'solvation-shells': figure(Solvation, 'concept', { en: 'Three ways to dress a lithium ion', es: 'Tres maneras de rodear a un ion de litio' }),
  'solvation-lab': figure(Solvation, 'lab', { en: 'From g(r) to a coordination number', es: 'De g(r) al número de coordinación' }),
  'reduction-ladder': figure(Reduction, 'concept', { en: 'Who takes the electron first', es: 'Quién recibe primero el electrón' }),
  'reduction-lab': figure(Reduction, 'lab', { en: 'Reduction order against electrode potential', es: 'Orden de reducción frente al potencial del electrodo' }),
  'sei-growth': figure(Sei, 'concept', { en: 'An interphase that slows its own growth', es: 'Una interfase que frena su propio crecimiento' }),
  'sei-growth-lab': figure(Sei, 'lab', { en: 'Tunneling and growth laws', es: 'Efecto túnel y leyes de crecimiento' }),
  'lithium-deposition': figure(Deposition, 'concept', { en: 'Slow and fast charging, side by side', es: 'Carga lenta y carga rápida, lado a lado' }),
  'lithium-deposition-lab': figure(Deposition, 'lab', { en: 'Concentration next to the electrode and Sand’s time', es: 'Concentración junto al electrodo y tiempo de Sand' }),
  'polysulfide-ladder': figure(Polysulfide, 'concept', { en: 'Sulfur on its way to Li₂S', es: 'El azufre en camino a Li₂S' }),
  'polysulfide-lab': figure(Polysulfide, 'lab', { en: 'Capacity, plateaus and the shuttle', es: 'Capacidad, mesetas y lanzadera' }),
  'md-loop': figure(MdLoop, 'concept', { en: 'The molecular dynamics loop', es: 'El ciclo de la dinámica molecular' }),
  'md-timestep-lab': figure(MdLoop, 'lab', { en: 'Time step and energy conservation', es: 'Paso de tiempo y conservación de la energía' }),
  'free-energy-landscape': figure(FreeEnergy, 'concept', { en: 'Crossing a barrier that is rarely crossed', es: 'Cruzar una barrera que casi nunca se cruza' }),
  'free-energy-lab': figure(FreeEnergy, 'lab', { en: 'Thermodynamic integration along a constraint', es: 'Integración termodinámica a lo largo de una restricción' }),
  'vibration-spectrum': figure(Spectrum, 'concept', { en: 'From a vibrating bond to a peak', es: 'De un enlace que vibra a un pico' }),
  'vibration-spectrum-lab': figure(Spectrum, 'lab', { en: 'Velocity autocorrelation and spectrum', es: 'Autocorrelación de velocidades y espectro' }),
  'oer-staircase': figure(Oer, 'concept', { en: 'Four steps from water to oxygen', es: 'Cuatro pasos del agua al oxígeno' }),
  'oer-lab': figure(Oer, 'lab', { en: 'Limiting step and overpotential', es: 'Paso limitante y sobrepotencial' }),
  'electron-hopping': figure(Marcus, 'concept', { en: 'An electron hopping between two sites', es: 'Un electrón que salta entre dos sitios' }),
  'marcus-lab': figure(Marcus, 'lab', { en: 'Marcus rate against driving force', es: 'Velocidad de Marcus frente a la fuerza impulsora' }),
  'interface-cell-lab': figure(InterfaceCell, 'lab', { en: 'Build the simulation cell', es: 'Arma la celda de simulación' }),
};

export function LessonWidget({ widgetKey, lang = 'en' }: { widgetKey: string; lang?: Lang }) {
  const widget = (widgets as Record<string, Entry | undefined>)[widgetKey];
  if (!widget) {
    return (
      <p className="rounded-md border border-warn bg-warn-soft px-3 py-2 text-sm text-warn">{uiText[lang].widget.unknown(widgetKey)}</p>
    );
  }
  return (
    <section aria-labelledby={`widget-${widgetKey}`} className="panel my-6 p-5" data-testid={`widget-${widgetKey}`}>
      <h3 id={`widget-${widgetKey}`} className="text-lg font-semibold">
        {widget.title[lang]}
      </h3>
      <div className="mt-4">{widget.render(lang)}</div>
    </section>
  );
}
