import '../devices';
import type { AnyLab } from '../engine';
import { emfCompensationLab } from './emf-compensation/emf-compensation.lab';
import { heatCapacityRatioLab } from './heat-capacity-ratio/heat-capacity-ratio.lab';
import { reversiblePendulumLab } from './reversible-pendulum/reversible-pendulum.lab';

export const LABS: readonly AnyLab[] = [emfCompensationLab, reversiblePendulumLab, heatCapacityRatioLab];

export function findLab(id: string): AnyLab | undefined {
  return LABS.find((lab) => lab.id === id);
}
