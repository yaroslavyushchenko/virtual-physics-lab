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
import { gasFlask } from './thermo/gas-flask';
import { microCompressor } from './thermo/micro-compressor';
import { waterManometer } from './thermo/water-manometer';
import { millisecondTimer } from './mechanics/millisecond-timer';
import { photogate } from './mechanics/photogate';
import { reversiblePendulum } from './mechanics/reversible-pendulum';

registerDevice(
  ammeter,
  battery,
  galvanometer,
  gasFlask,
  key,
  microCompressor,
  millisecondTimer,
  photogate,
  resistanceBox,
  resistor,
  reversiblePendulum,
  rheochord,
  selectorSwitch,
  standardCell,
  voltmeter,
  waterManometer,
);
