export interface StudentAnswer {
  readonly value: number | null;
  readonly error: number | null;
}

/** What is kept for one variant of a lab between page loads. All numbers in SI. */
export interface SavedVariant {
  readonly trials: number;
  readonly journal: Readonly<Record<string, readonly (number | null)[]>>;
  readonly controls: Readonly<Record<string, Readonly<Record<string, number>>>>;
  /** The student's own results: value and absolute error per answer, SI. */
  readonly answers?: Readonly<Record<string, StudentAnswer>>;
  readonly savedAt: number;
}

const PREFIX = 'physics-labs';

const variantKey = (labId: string, seed: number) => `${PREFIX}:${labId}:variant:${seed}`;
const lastSeedKey = (labId: string) => `${PREFIX}:${labId}:last-variant`;

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** localStorage wrapper; quietly does nothing when storage is unavailable or full. */
export const labStorage = {
  loadVariant(labId: string, seed: number): SavedVariant | null {
    try {
      const raw = storage()?.getItem(variantKey(labId, seed));
      if (!raw) return null;
      const data = JSON.parse(raw) as Partial<SavedVariant>;
      if (typeof data.trials !== 'number' || typeof data.journal !== 'object' || typeof data.controls !== 'object') {
        return null;
      }
      return data as SavedVariant;
    } catch {
      return null;
    }
  },

  saveVariant(labId: string, seed: number, data: SavedVariant): void {
    try {
      storage()?.setItem(variantKey(labId, seed), JSON.stringify(data));
    } catch {
      // Storage full or disabled: the work simply is not kept.
    }
  },

  removeVariant(labId: string, seed: number): void {
    storage()?.removeItem(variantKey(labId, seed));
  },

  loadLastSeed(labId: string): number | null {
    const v = Number.parseInt(storage()?.getItem(lastSeedKey(labId)) ?? '', 10);
    return Number.isFinite(v) ? v : null;
  },

  saveLastSeed(labId: string, seed: number): void {
    try {
      storage()?.setItem(lastSeedKey(labId), String(seed));
    } catch {
      // ignore
    }
  },
};
