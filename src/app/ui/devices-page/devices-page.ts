import { Component } from '@angular/core';
import '../../devices';
import { listDevices, toSI, type Domain } from '../../engine';
import { CatHeading, CatSubheading } from '../catalyst/heading';
import { CatText } from '../catalyst/text';
import { formatValue } from '../format';
import { SiteHeader } from '../site-header';
import { DevicePreview } from './device-preview';

/** What joins a port of each kind to another, as a lab declares it. */
const CONNECTION: Record<Domain, string> = {
  electric: 'дріт',
  pneumatic: 'шланг',
  signal: 'кабель',
  mount: 'кріплення',
};

/** Every registered device, each one working on its own small bench, with its ports and passport. */
@Component({
  selector: 'devices-page',
  imports: [SiteHeader, CatHeading, CatSubheading, CatText, DevicePreview],
  template: `
    <div class="min-h-svh bg-zinc-100 dark:bg-zinc-950">
      <site-header section="devices" />

      <main class="mx-auto max-w-6xl px-6 py-12">
        <h1 catHeading>Прилади</h1>
        <p catText class="mt-2 max-w-2xl text-pretty">З цих приладів складаються роботи. Кожен працює, як на столі: його можна вмикати, крутити й перемикати.</p>

        <ul class="mt-8 grid items-start gap-6 lg:grid-cols-2">
          @for (d of devices; track d.type) {
            <li class="overflow-hidden rounded-xl bg-white shadow-xs ring-1 ring-zinc-950/5 dark:bg-zinc-900 dark:ring-white/10">
              <device-preview [type]="d.type" />
              <div class="p-6">
                <div class="flex items-baseline justify-between gap-4">
                  <h2 catSubheading class="text-pretty">{{ d.title }}</h2>
                  <code class="shrink-0 font-mono text-xs/6 text-zinc-500 dark:text-zinc-400">{{ d.type }}</code>
                </div>

                @if (d.ports.length > 0) {
                  <h3 class="mt-4 text-sm/6 font-medium text-zinc-950 dark:text-white">Порти</h3>
                  <dl class="mt-1 text-sm/6">
                    @for (p of d.ports; track p.id) {
                      <div class="flex items-baseline justify-between gap-6 border-t border-zinc-950/5 py-2 first:border-none dark:border-white/5">
                        <dt class="text-zinc-500 dark:text-zinc-400">
                          <code class="font-mono text-zinc-950 dark:text-white">{{ p.id }}</code>
                          @if (p.label) {
                            <span class="ml-2">{{ p.label }}</span>
                          }
                        </dt>
                        <dd class="shrink-0 text-zinc-950 dark:text-white">{{ p.connection }}</dd>
                      </div>
                    }
                  </dl>
                }

                @if (d.params.length > 0) {
                  <h3 class="mt-4 text-sm/6 font-medium text-zinc-950 dark:text-white">Паспорт</h3>
                  <dl class="mt-1 text-sm/6">
                    @for (p of d.params; track p.key) {
                      <div class="flex items-baseline justify-between gap-6 border-t border-zinc-950/5 py-2 first:border-none dark:border-white/5">
                        <dt class="text-pretty text-zinc-500 dark:text-zinc-400">{{ p.label }}</dt>
                        <dd class="shrink-0 text-right whitespace-nowrap text-zinc-950 tabular-nums dark:text-white">{{ p.value }}</dd>
                      </div>
                    }
                  </dl>
                }
              </div>
            </li>
          }
        </ul>
      </main>
    </div>
  `,
})
export class DevicesPage {
  protected readonly devices = listDevices()
    .map((def) => ({
      type: def.type,
      title: def.title,
      ports: Object.entries(def.ports).map(([id, spec]) => ({ id, label: spec.label ?? '', connection: CONNECTION[spec.domain] })),
      params: Object.entries(def.params).map(([key, spec]) => ({ key, label: spec.label, value: formatValue(toSI(spec.default, spec.unit), spec.unit) })),
    }))
    .sort((a, b) => a.title.localeCompare(b.title, 'uk'));
}
