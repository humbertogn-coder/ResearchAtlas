'use client';

import { useState } from 'react';
import { ATOM, Caption, Slider, tr, type FigureProps } from '../figure-kit';

const AVOGADRO = 6.02214076e23;

/**
 * Builds the cross-section of a slab | electrolyte | vacuum cell for an AIMD
 * run and counts atoms, with the same arithmetic as the lesson's Python script.
 * The electrolyte is a DME-like ether with an LiFSI-like salt.
 */
export function cellCounts(lateral: number, layers: number, electrolyte: number, saltPerSolvent: number) {
  const area = lateral * lateral;
  const unitMass = 90.12 + saltPerSolvent * 187.07;
  const units = (1.0 * area * electrolyte * 1e-24 * AVOGADRO) / unitMass;
  const solvent = Math.round(units);
  const salt = Math.round(units * saltPerSolvent);
  const metal = layers * Math.round(area / 3.51 ** 2);
  const atoms = metal + solvent * 16 + salt * 10;
  return { solvent, salt, metal, atoms, relativeCost: (atoms / 200) ** 3 };
}

export function InterfaceCellFigure({ lang }: FigureProps) {
  const [lateral, setLateral] = useState(14.04);
  const [layers, setLayers] = useState(5);
  const [electrolyte, setElectrolyte] = useState(16);
  const [vacuum, setVacuum] = useState(12);
  const [salt, setSalt] = useState(0.12);
  const counts = cellCounts(lateral, layers, electrolyte, salt);
  const layerSpacing = 1.75; // A between (100) layers of a bcc metal with a = 3.51 A
  const height = layers * layerSpacing + electrolyte + vacuum;
  const W = 640;
  const H = 300;
  const scale = Math.min(250 / height, 7);
  const width = Math.min(260, lateral * scale);
  const x0 = 40;
  const y = (z: number) => 280 - z * scale;
  const perRow = Math.max(1, Math.round(lateral / 3.51));
  const slabTop = layers * layerSpacing;
  // Evenly spread positions from a two-dimensional low-discrepancy (R2) sequence;
  // every n-th position is a salt unit, so salt is spread through the liquid.
  const total = counts.solvent + counts.salt;
  const saltEvery = counts.salt > 0 ? Math.max(1, Math.floor(total / counts.salt)) : 0;
  const molecules = Array.from({ length: total }, (_, i) => {
    const u = (0.5 + (i + 1) * 0.7548776662) % 1;
    const v = (0.5 + (i + 1) * 0.569840291) % 1;
    const salt = saltEvery > 0 && i % saltEvery === 0 && i / saltEvery < counts.salt;
    return { x: x0 + 8 + u * (width - 16), z: slabTop + 1.5 + v * Math.max(1, electrolyte - 3), salt };
  });
  return (
    <div>
      <div className="flex flex-wrap gap-4">
        <Slider label={tr(lang, 'Lateral cell size', 'Tamaño lateral de la celda')} value={lateral} min={7.02} max={21.06} step={3.51} onChange={setLateral} format={(v) => `${v.toFixed(2)} Å (${Math.round(v / 3.51)}×${Math.round(v / 3.51)})`} />
        <Slider label={tr(lang, 'Metal layers', 'Capas de metal')} value={layers} min={3} max={8} step={1} onChange={setLayers} format={(v) => String(v)} />
        <Slider label={tr(lang, 'Electrolyte thickness', 'Grosor del electrolito')} value={electrolyte} min={8} max={30} step={1} onChange={setElectrolyte} format={(v) => `${v} Å`} />
        <Slider label={tr(lang, 'Vacuum', 'Vacío')} value={vacuum} min={0} max={20} step={1} onChange={setVacuum} format={(v) => `${v} Å`} />
        <Slider label={tr(lang, 'Salt per solvent molecule', 'Sal por molécula de disolvente')} value={salt} min={0} max={0.5} step={0.02} onChange={setSalt} format={(v) => v.toFixed(2)} />
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={tr(
          lang,
          `Side view of the simulation cell: ${layers} metal layers, ${electrolyte} Å of electrolyte with ${counts.solvent} solvent molecules and ${counts.salt} salt units, and ${vacuum} Å of vacuum. ${counts.atoms} atoms in total.`,
          `Vista lateral de la celda de simulación: ${layers} capas de metal, ${electrolyte} Å de electrolito con ${counts.solvent} moléculas de disolvente y ${counts.salt} unidades de sal, y ${vacuum} Å de vacío. ${counts.atoms} átomos en total.`,
        )}
        className="mt-3 h-auto w-full rounded-md border border-line bg-sunken"
      >
        <rect x={x0} y={y(height)} width={width} height={height * scale} fill="var(--surface)" stroke="var(--ink-muted)" strokeDasharray="5 4" />
        {Array.from({ length: layers }, (_, layer) =>
          Array.from({ length: perRow }, (_, i) => (
            <circle
              key={`${layer}-${i}`}
              cx={x0 + ((i + (layer % 2 ? 0.5 : 0.25)) * width) / perRow}
              cy={y(layer * layerSpacing + 0.9)}
              r={Math.max(2, 0.8 * scale)}
              fill={ATOM.Li}
              opacity={layer < 2 ? 0.45 : 0.9}
            />
          )),
        )}
        {molecules.map((m, i) => (
          <circle key={i} cx={m.x} cy={y(m.z)} r={Math.max(2.5, 1.1 * scale)} fill={m.salt ? ATOM.S : ATOM.O} opacity="0.8" />
        ))}
        {vacuum > 0 ? (
          <text x={x0 + width / 2} y={y(height - vacuum / 2)} textAnchor="middle" fontSize="11" fill="var(--ink-muted)">
            {tr(lang, 'vacuum', 'vacío')}
          </text>
        ) : null}
        <g fontSize="11" fill="var(--ink)">
          <text x={x0 + width + 16} y={y(slabTop / 2)} dy="0.32em">
            {tr(lang, `metal slab, ${counts.metal} atoms (two bottom layers fixed)`, `placa de metal, ${counts.metal} átomos (dos capas inferiores fijas)`)}
          </text>
          <text x={x0 + width + 16} y={y(slabTop + electrolyte / 2)} dy="0.32em">
            {tr(lang, `electrolyte: ${counts.solvent} solvent + ${counts.salt} salt`, `electrolito: ${counts.solvent} disolvente + ${counts.salt} sal`)}
          </text>
          <text x={x0 + width + 16} y="24">
            {tr(lang, `total ${counts.atoms} atoms`, `total ${counts.atoms} átomos`)}
          </text>
          <text x={x0 + width + 16} y="42">
            {tr(lang, `cost per step ≈ ${counts.relativeCost.toFixed(1)}× a 200-atom cell`, `costo por paso ≈ ${counts.relativeCost.toFixed(1)}× una celda de 200 átomos`)}
          </text>
          <text x={x0 + width + 16} y="60" fill="var(--ink-muted)">
            {tr(lang, `cell height ${height.toFixed(1)} Å`, `altura de la celda ${height.toFixed(1)} Å`)}
          </text>
        </g>
      </svg>
      <Caption>
        {tr(
          lang,
          'Purple: metal atoms (faded: fixed bottom layers). Red: solvent molecules; yellow: salt units, placed at evenly spread positions only to show their number. A real cell is packed with a tool such as Packmol and equilibrated. Every doubling of the atom count costs about eight times more per step.',
          'Morado: átomos del metal (atenuados: capas inferiores fijas). Rojo: moléculas de disolvente; amarillo: unidades de sal, colocadas en posiciones repartidas solo para mostrar cuántas son. Una celda real se llena con una herramienta como Packmol y se equilibra. Cada vez que se duplica el número de átomos, cada paso cuesta unas ocho veces más.',
        )}
      </Caption>
    </div>
  );
}
