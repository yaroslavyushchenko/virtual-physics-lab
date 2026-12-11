import '../devices';
import type { AnyLab } from '../engine';
import { emfCompensationLab } from './emf-compensation/emf-compensation.lab';

export const LABS: readonly AnyLab[] = [emfCompensationLab];

export function findLab(id: string): AnyLab | undefined {
  return LABS.find((lab) => lab.id === id);
}
