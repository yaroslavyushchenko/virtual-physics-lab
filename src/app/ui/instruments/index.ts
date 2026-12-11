import { ammeterView } from './ammeter.view';
import { batteryView } from './battery.view';
import { galvanometerView } from './galvanometer.view';
import { keyView } from './key.view';
import { resistanceBoxView } from './resistance-box.view';
import { resistorView } from './resistor.view';
import { rheochordView } from './rheochord.view';
import { selectorSwitchView } from './selector-switch.view';
import { standardCellView } from './standard-cell.view';
import { registerView } from './view-registry';
import { voltmeterView } from './voltmeter.view';

registerView(
  ammeterView,
  batteryView,
  galvanometerView,
  keyView,
  resistanceBoxView,
  resistorView,
  rheochordView,
  selectorSwitchView,
  standardCellView,
  voltmeterView,
);
