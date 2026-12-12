/** Clément–Desormes: γ = H / (H − h) from the level differences before and after the release. */
export function gammaFromLevels(H: number, h: number): number {
  return H / (H - h);
}
