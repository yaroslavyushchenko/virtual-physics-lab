import { registerDevice } from '../engine';
import { ammeter } from './electric/ammeter';
import { battery } from './electric/battery';
import { galvanometer } from './electric/galvanometer';
import { key } from './electric/key';
import { resistanceBox } from './electric/resistance-box';
import { resistor } from './electric/resistor';
import { rheochord } from './electric/rheochord';
import { selectorSwitch } from './electric/selector-switch';
import { standardCell } from './electric/standard-cell';
import { voltmeter } from './electric/voltmeter';

registerDevice(
  ammeter,
  battery,
  galvanometer,
  key,
  resistanceBox,
  resistor,
  rheochord,
  selectorSwitch,
  standardCell,
  voltmeter,
);
