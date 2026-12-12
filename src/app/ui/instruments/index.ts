import { ammeterView } from './ammeter.view';
import { batteryView } from './battery.view';
import { galvanometerView } from './galvanometer.view';
import { gasFlaskView } from './gas-flask.view';
import { keyView } from './key.view';
import { microCompressorView } from './micro-compressor.view';
import { millisecondTimerView } from './millisecond-timer.view';
import { photogateView } from './photogate.view';
import { resistanceBoxView } from './resistance-box.view';
import { resistorView } from './resistor.view';
import { reversiblePendulumView } from './reversible-pendulum.view';
import { rheochordView } from './rheochord.view';
import { selectorSwitchView } from './selector-switch.view';
import { standardCellView } from './standard-cell.view';
import { registerView } from './view-registry';
import { voltmeterView } from './voltmeter.view';
import { waterManometerView } from './water-manometer.view';

registerView(
  ammeterView,
  batteryView,
  galvanometerView,
  gasFlaskView,
  keyView,
  microCompressorView,
  millisecondTimerView,
  photogateView,
  resistanceBoxView,
  resistorView,
  reversiblePendulumView,
  rheochordView,
  selectorSwitchView,
  standardCellView,
  voltmeterView,
  waterManometerView,
);
