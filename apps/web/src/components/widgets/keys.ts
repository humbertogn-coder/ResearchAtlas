/**
 * Keys of the interactive figures a lesson can show, inline with a line
 * {{widget:key}} or as its "Try it" example (lessons.widget_key). The registry
 * must implement exactly these keys; a unit test checks that every key used in
 * content/learning is listed here.
 */
export const figureKeys = [
  'arrhenius-rate',
  'kmc-event-selection',
  'solvation-shells',
  'solvation-lab',
  'reduction-ladder',
  'reduction-lab',
  'sei-growth',
  'sei-growth-lab',
  'lithium-deposition',
  'lithium-deposition-lab',
  'polysulfide-ladder',
  'polysulfide-lab',
  'md-loop',
  'md-timestep-lab',
  'free-energy-landscape',
  'free-energy-lab',
  'vibration-spectrum',
  'vibration-spectrum-lab',
  'oer-staircase',
  'oer-lab',
  'electron-hopping',
  'marcus-lab',
  'interface-cell-lab',
] as const;
export type FigureKey = (typeof figureKeys)[number];
