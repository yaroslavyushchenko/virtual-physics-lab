import { solveLinear } from '../../core/linear';
import { UnionFind } from '../../core/union-find';

export interface CircuitDescription {
  readonly nodeCount: number;
  readonly resistors: readonly { readonly a: number; readonly b: number; readonly ohms: number }[];
  readonly shorts: readonly (readonly [number, number])[];
  readonly sources: readonly {
    readonly plus: number;
    readonly minus: number;
    readonly emf: number;
    readonly name: string;
  }[];
}

export interface CircuitSolution {
  voltage(node: number): number;
  sourceCurrent(name: string): number;
}

/**
 * Modified nodal analysis, exact for linear circuits.
 * Ideal connections merge nodes instead of adding tiny resistances, and every
 * connected part of the circuit gets its own reference node, so open branches
 * carry exactly no current and the matrix stays well conditioned.
 */
export function solveCircuit(circuit: CircuitDescription): CircuitSolution {
  const { nodeCount, resistors, shorts, sources } = circuit;

  const merged = new UnionFind(nodeCount);
  for (const [a, b] of shorts) merged.union(a, b);
  const node = (n: number) => merged.find(n);

  const parts = new UnionFind(nodeCount);
  for (const r of resistors) if (Number.isFinite(r.ohms)) parts.union(node(r.a), node(r.b));
  for (const s of sources) {
    if (node(s.plus) === node(s.minus)) throw new Error(`Source "${s.name}" is short-circuited`);
    parts.union(node(s.plus), node(s.minus));
  }

  const unknown = new Map<number, number>();
  const groundedParts = new Set<number>();
  for (let n = 0; n < nodeCount; n++) {
    if (node(n) !== n) continue;
    const part = parts.find(n);
    if (!groundedParts.has(part)) {
      groundedParts.add(part);
      continue;
    }
    unknown.set(n, unknown.size);
  }
  const idx = (n: number): number => unknown.get(node(n)) ?? -1;

  const nv = unknown.size;
  const size = nv + sources.length;
  const A = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const z = new Array<number>(size).fill(0);

  for (const r of resistors) {
    if (!Number.isFinite(r.ohms) || node(r.a) === node(r.b)) continue;
    if (r.ohms <= 0) throw new Error('Zero resistance must be stamped as a short');
    const g = 1 / r.ohms;
    const a = idx(r.a);
    const b = idx(r.b);
    if (a >= 0) A[a]![a]! += g;
    if (b >= 0) A[b]![b]! += g;
    if (a >= 0 && b >= 0) {
      A[a]![b]! -= g;
      A[b]![a]! -= g;
    }
  }

  sources.forEach((s, k) => {
    const row = nv + k;
    const p = idx(s.plus);
    const m = idx(s.minus);
    if (p >= 0) {
      A[p]![row]! += 1;
      A[row]![p]! += 1;
    }
    if (m >= 0) {
      A[m]![row]! -= 1;
      A[row]![m]! -= 1;
    }
    z[row] = s.emf;
  });

  const x = size > 0 ? solveLinear(A, z) : [];
  const sourceIndex = new Map(sources.map((s, k) => [s.name, nv + k]));

  return {
    voltage(n) {
      const i = idx(n);
      return i < 0 ? 0 : x[i]!;
    },
    sourceCurrent(name) {
      const i = sourceIndex.get(name);
      if (i === undefined) throw new Error(`No source "${name}"`);
      return x[i]!;
    },
  };
}
