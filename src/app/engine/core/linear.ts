/** Solves A·x = b by Gaussian elimination with partial pivoting. Inputs are not mutated. */
export function solveLinear(matrix: readonly (readonly number[])[], rhs: readonly number[]): number[] {
  const n = rhs.length;
  const A = matrix.map((row) => [...row]);
  const b = [...rhs];
  const scale = Math.max(1e-300, ...A.flatMap((row) => row.map(Math.abs)));

  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r;
    if (Math.abs(A[p]![c]!) < scale * 1e-14) {
      throw new Error('Singular system: check the circuit for a loop of voltage sources or a shorted source');
    }
    [A[c], A[p]] = [A[p]!, A[c]!];
    [b[c], b[p]] = [b[p]!, b[c]!];
    const pivotRow = A[c]!;
    for (let r = c + 1; r < n; r++) {
      const row = A[r]!;
      const f = row[c]! / pivotRow[c]!;
      if (f === 0) continue;
      for (let k = c; k < n; k++) row[k]! -= f * pivotRow[k]!;
      b[r]! -= f * b[c]!;
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    const row = A[r]!;
    let s = b[r]!;
    for (let k = r + 1; k < n; k++) s -= row[k]! * x[k]!;
    x[r] = s / row[r]!;
  }
  return x;
}
