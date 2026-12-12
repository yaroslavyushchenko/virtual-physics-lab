import { defineLab, uniform } from '../../engine';

/**
 * The compressor is the base of the setup with the flask standing on it; the flask's tube runs to the
 * manometer's inlet. Placements follow the views: the flask's bottom is the compressor's top, its tube
 * ends at (520, 80) of its view, and the manometer's inlet is at (0, 40) of its own.
 */
export const heatCapacityRatioLab = defineLab({
  id: 'heat-capacity-ratio',
  title: 'Визначення відношення теплоємностей повітря за сталих тиску та об’єму',
  topic: 'Молекулярна фізика',
  number: 'Т7',
  photo: 'labs/heat-capacity-ratio.jpg',
  description:
    'Скляна колба з краном, мікрокомпресор і відкритий водяний манометр. Методом Клемана–Дезорма виміряйте різницю рівнів ' +
    'до і після короткочасного випуску повітря та обчисліть показник адіабати γ = Cp / Cv.',

  procedure: [
    'Перевірте, що кран колби закритий.',
    [
      'Увімкніть компресор і накачайте повітря, стежачи за манометром. Вимкніть компресор, коли різниця рівнів трохи перевищить потрібну.',
      'Під час накачування повітря нагрівається, а охолонувши, трохи зменшить тиск.',
    ],
    [
      'Зачекайте, доки рівні в манометрі перестануть змінюватися. Відрахуйте положення обох менісків у лупі й запишіть різницю рівнів H.',
      'Повітря в колбі за цей час набуває кімнатної температури.',
    ],
    [
      'Натисніть на рукоятку крана й одразу відпустіть.',
      'Колба на мить з’єднається з атмосферою, повітря адіабатно розшириться й охолоне.',
    ],
    ['Зачекайте, доки рівні знову встановляться, і запишіть різницю рівнів h.', 'Повітря нагрівається за сталого об’єму.'],
    'Повторіть досліди для різних H від 60 до 150 мм, не менш як 10 разів.',
    'Для кожного досліду обчисліть γ = H / (H − h), знайдіть середнє значення і похибку, впишіть результат у поле «Результат».',
  ],

  devices: {
    K: { type: 'micro-compressor', label: 'Мікрокомпресор' },
    F: {
      type: 'gas-flask',
      label: 'Скляна колба з краном',
      params: {
        gamma: uniform(1.385, 1.405, 0.001),
        heatTime: uniform(10, 16, 0.5),
        roomTemperature: uniform(291.15, 297.15, 0.5),
        atmosphere: uniform(99.5, 102.5, 0.1),
      },
      hidden: ['gamma', 'heatTime', 'fillTime', 'ventTime', 'leakTime'],
    },
    M: { type: 'water-manometer', label: 'Водяний манометр', portLabels: { inlet: 'до колби' } },
  },
  wires: [],
  tubes: [
    ['K.outlet', 'F.inlet'],
    ['F.outlet', 'M.inlet'],
  ],

  journal: {
    H: { label: 'H', unit: 'mm', instrumentError: 1, hint: 'Різниця рівнів після накачування, коли повітря охолонуло' },
    h: { label: 'h', unit: 'mm', instrumentError: 1, hint: 'Різниця рівнів після випуску, коли повітря нагрілося' },
  },
  journalNote: 'Різниця рівнів води в манометрі до і після випуску повітря, у мм вод. ст.',
  errorsNote:
    'Прилади з похибками, як справжні: закритий кран трохи пропускає повітря. Вимкніть, щоб колба була ідеально герметична.',
  trials: { default: 10, max: 15 },

  answer: {
    gamma: { label: 'γ = H / (H − h)', unit: '', expected: (p) => p('F.gamma') },
  },

  bench: { width: 1060, height: 840 },
  layout: {
    K: { x: 40, y: 420 },
    F: { x: 86.5, y: 20 },
    M: { x: 650, y: 60 },
  },
});
