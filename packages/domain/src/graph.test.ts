import { describe, expect, it } from 'vitest';
import { layoutByPrerequisites, prerequisiteLevels } from './graph';

const requires = (source: string, target: string) => ({ source, target, type: 'requires' as const });

describe('prerequisiteLevels', () => {
  it('uses the longest prerequisite chain', () => {
    const levels = prerequisiteLevels(
      ['qm', 'solids', 'dft', 'md', 'aimd'],
      [requires('dft', 'qm'), requires('dft', 'solids'), requires('aimd', 'dft'), requires('aimd', 'md')],
    );
    expect(Object.fromEntries(levels)).toEqual({ qm: 0, solids: 0, dft: 1, md: 0, aimd: 2 });
  });

  it('ignores other edge types and edges to unknown nodes', () => {
    const levels = prerequisiteLevels(
      ['a', 'b'],
      [{ source: 'a', target: 'b', type: 'uses' }, requires('a', 'missing')],
    );
    expect(Object.fromEntries(levels)).toEqual({ a: 0, b: 0 });
  });

  it('terminates on a cycle', () => {
    const levels = prerequisiteLevels(['a', 'b', 'c'], [requires('a', 'b'), requires('b', 'c'), requires('c', 'a')]);
    expect(levels.size).toBe(3);
    expect(Math.max(...levels.values())).toBe(2);
  });
});

describe('layoutByPrerequisites', () => {
  const nodes = [
    { id: 'qm', title: 'Quantum mechanics' },
    { id: 'solids', title: 'Crystalline solids' },
    { id: 'dft', title: 'DFT' },
    { id: 'xc', title: 'Functionals' },
  ];
  const edges = [requires('dft', 'qm'), requires('dft', 'solids'), requires('xc', 'dft')];

  it('places each level in its own column, foundations first', () => {
    const positions = layoutByPrerequisites(nodes, edges, { column: 100, row: 10 });
    expect(positions.get('qm')?.x).toBe(0);
    expect(positions.get('solids')?.x).toBe(0);
    expect(positions.get('dft')?.x).toBe(100);
    expect(positions.get('xc')?.x).toBe(200);
  });

  it('centers columns vertically and never overlaps two nodes', () => {
    const positions = layoutByPrerequisites(nodes, edges, { column: 100, row: 10 });
    expect([positions.get('solids')?.y, positions.get('qm')?.y].sort()).toEqual([-5, 5]);
    expect(positions.get('dft')?.y).toBe(0);
    const keys = [...positions.values()].map((p) => `${p.x}:${p.y}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('orders a column to follow its neighbors and so avoids a crossing', () => {
    // a1 -> b2 and a2 -> b1 by title order would cross; the sweep uncrosses them.
    const crossing = layoutByPrerequisites(
      [
        { id: 'a1', title: 'A1' },
        { id: 'a2', title: 'A2' },
        { id: 'b1', title: 'B1' },
        { id: 'b2', title: 'B2' },
      ],
      [requires('b2', 'a1'), requires('b1', 'a2')],
    );
    const leftOrder = Math.sign(crossing.get('a1')!.y - crossing.get('a2')!.y);
    const rightOrder = Math.sign(crossing.get('b2')!.y - crossing.get('b1')!.y);
    expect(leftOrder).not.toBe(0);
    expect(leftOrder).toBe(rightOrder);
  });

  it('is deterministic regardless of input order', () => {
    const a = layoutByPrerequisites(nodes, edges);
    const b = layoutByPrerequisites([...nodes].reverse(), [...edges].reverse());
    expect(Object.fromEntries(a)).toEqual(Object.fromEntries(b));
  });
});
