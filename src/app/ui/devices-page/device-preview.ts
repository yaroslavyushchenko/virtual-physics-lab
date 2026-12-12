import { Component, computed, inject, input, OnInit } from '@angular/core';
import { defineLab, getDevice } from '../../engine';
import { LabBench } from '../bench/bench';
import { LabSession } from '../bench/lab-session';
import { LabFaults } from '../lab-page/lab-faults';
import { findView } from '../instruments/view-registry';

/** Room around the instrument: some views draw a little past their size (handles, a centred fork). */
const PAD = 60;

/** One device alone on a small bench, working: a scene with nothing but this device in it. */
@Component({
  selector: 'device-preview',
  imports: [LabBench, LabFaults],
  providers: [LabSession],
  host: { class: 'block h-80' },
  template: `<lab-bench class="size-full" /><lab-faults />`,
})
export class DevicePreview implements OnInit {
  readonly type = input.required<string>();
  private readonly session = inject(LabSession);

  private readonly size = computed(() => {
    const s = findView(this.type())?.size ?? { w: 300, h: 200 };
    return { w: s.w + 2 * PAD, h: s.h + 2 * PAD };
  });

  ngOnInit(): void {
    const type = this.type();
    const lab = defineLab({
      id: `device:${type}`,
      title: getDevice(type).title,
      // No label: a scale or badge that shows the device's label in a lab stays blank here.
      devices: { D: { type, label: '' } },
      wires: [],
      journal: {},
      answer: {},
      bench: { width: this.size().w, height: this.size().h },
      layout: { D: { x: PAD, y: PAD } },
    });
    this.session.start(lab, 1, { persist: false });
  }
}
