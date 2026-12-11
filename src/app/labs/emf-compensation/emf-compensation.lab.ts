import { defineLab, uniform } from '../../engine';
import { balancePosition, emfFromLengths } from './theory';

/**
 * Working circuit:  E(+) — K1 — A ═══ rheochord ═══ B — E(−)
 * Comparison branch: A — (+)En(−) — K2·1 ┐
 *                    A — (+)Ex(−) — K2·2 ┴ K2·common — G — Rd — C (slider)
 * Both cells face A with their plus terminal, i.e. they oppose U_AC.
 */
export const emfCompensationLab = defineLab({
  id: 'emf-compensation',
  title: 'Вимірювання ЕРС методом компенсації',
  topic: 'Електрика',
  description:
    'Потенціометр з реохордом. Знайдіть положення повзунка, за яких струм через гальванометр дорівнює нулю, ' +
    'спочатку для нормального елемента Eₙ, потім для досліджуваного Eₓ, і обчисліть Eₓ.',

  procedure: [
    'Переконайтеся, що додатковий опір R_д стоїть на максимумі (повзунок праворуч, діапазон МОм).',
    'Замкніть ключ K₁, щоб через реохорд пішов робочий струм.',
    'Поставте перемикач K₂ у положення 1 — до гальванометра підключено нормальний елемент Eₙ.',
    'Пересуваючи повзунок реохорда, знайдіть положення, за якого стрілка гальванометра на нулі.',
    'Поблизу нуля поступово зменшуйте R_д до нуля й уточнюйте положення повзунка кнопками «точно».',
    'Відрахуйте положення контакту за шкалою реохорда (під повзунком є лупа) і впишіть l₁ у журнал. Поверніть R_д на максимум.',
    'Поставте K₂ у положення 2 (досліджуваний елемент Eₓ) і так само знайдіть та запишіть l₁′.',
    'Після кожного вимірювання відводьте повзунок убік і шукайте компенсацію заново. ' +
      'Чергуйте l₁ та l₁′: робочий елемент E повільно розряджається.',
    'Повторіть вимірювання 5–10 разів. Журнал обчислить середні, випадкову похибку (коефіцієнт Стьюдента, P = 0,95) ' +
      'і похибку Eₓ = Eₙ · l₁′ / l₁.',
  ],

  devices: {
    E: {
      type: 'battery',
      label: 'E',
      params: { emf: uniform(3.5, 4.5), r: uniform(0.1, 1), discharge: 0.05, wander: 0.02 },
    },
    K1: { type: 'key', label: 'K₁' },
    AB: { type: 'rheochord', label: 'Реохорд', params: { L: 30, R: uniform(9.5, 10.5) } },
    En: { type: 'standard-cell', label: 'Eₙ', params: { emf: 1.0183, r: uniform(1, 5) } },
    Ex: { type: 'battery', label: 'Eₓ', params: { emf: uniform(1.0, 1.6), r: uniform(1, 5) }, hidden: ['emf'] },
    K2: { type: 'selector-switch', label: 'K₂' },
    G: { type: 'galvanometer', label: 'G', params: { R: 20 } },
    Rd: { type: 'resistance-box', label: 'R_д' },
  },

  wires: [
    ['E.+', 'K1.b'],
    ['AB.A', 'K1.a', 'En.+', 'Ex.+'],
    ['AB.B', 'E.-'],
    ['En.-', 'K2.1'],
    ['Ex.-', 'K2.2'],
    ['K2.common', 'G.+'],
    ['G.-', 'Rd.a'],
    ['Rd.b', 'AB.slider'],
  ],

  // Balance is only reachable if the voltage across the whole wire exceeds both EMFs.
  constraints: [(p) => (p('E.emf') * p('AB.R')) / (p('AB.R') + p('E.r')) > 1.02 * Math.max(p('En.emf'), p('Ex.emf'))],

  journal: {
    l1: { label: 'l₁', unit: 'cm', instrumentError: 0.05, hint: 'K₂ = 1 (нормальний елемент), стрілка на нулі' },
    l1p: { label: 'l₁′', unit: 'cm', instrumentError: 0.05, hint: 'K₂ = 2 (досліджуваний елемент), стрілка на нулі' },
  },
  trials: { default: 5, max: 15 },

  answer: {
    Ex: {
      label: 'Eₓ = Eₙ · l₁′ / l₁',
      unit: 'V',
      formula: (j, p) => emfFromLengths(p('En.emf'), j.l1, j.l1p),
      expected: (p) => p('Ex.emf'),
    },
  },

  hints: (p, read) => {
    if (read('K1.closed') !== 1) return ['Замкніть ключ K₁: без робочого струму на реохорді немає напруги.'];
    const k = read('K2.position');
    if (k === 0) return ['Поставте K₂ у положення 1, щоб порівняти реохорд з нормальним елементом Eₙ.'];
    const w = { E: p('E.emf'), r0: p('E.r'), R: p('AB.R'), L: p('AB.L') };
    const lStar = balancePosition(w, p(k === 1 ? 'En.emf' : 'Ex.emf')) * 100;
    const tips = [
      `Зараз до гальванометра підключено ${k === 1 ? 'нормальний елемент Eₙ' : 'досліджуваний елемент Eₓ'}. ` +
        'Якщо стрілка відхиляється вправо, повзунок треба вести ліворуч, і навпаки.',
    ];
    if (read('Rd.R') < 1 && Math.abs(read('AB.position') * 100 - lStar) > 0.5) {
      tips.push('Додатковий опір на нулі далеко від компенсації шкодить нормальному елементу й гальванометру.');
    }
    return tips;
  },

  bench: { width: 1180, height: 950 },
  layout: {
    K1: { x: 60, y: 80 },
    E: { x: 920, y: 80 },
    En: { x: 60, y: 280 },
    Ex: { x: 60, y: 480 },
    K2: { x: 330, y: 360 },
    G: { x: 560, y: 260 },
    Rd: { x: 640, y: 550 },
    AB: { x: 60, y: 770 },
  },
});
