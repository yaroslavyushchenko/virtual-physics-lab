import type { AnyDevice } from './types';

const devices = new Map<string, AnyDevice>();

export function registerDevice(...defs: AnyDevice[]): void {
  for (const def of defs) {
    const existing = devices.get(def.type);
    if (existing && existing !== def) throw new Error(`Device type "${def.type}" is already registered`);
    devices.set(def.type, def);
  }
}

export function getDevice(type: string): AnyDevice {
  const def = devices.get(type);
  if (!def) throw new Error(`Unknown device type "${type}"`);
  return def;
}

export function listDevices(): AnyDevice[] {
  return [...devices.values()];
}
