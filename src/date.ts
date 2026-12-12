import type { Lang } from './types';

// Explicit month names also work in browsers with reduced ICU locale data.
const weekdays = {
  mk: ['Недела', 'Понеделник', 'Вторник', 'Среда', 'Четврток', 'Петок', 'Сабота'],
  sq: ['E diel', 'E hënë', 'E martë', 'E mërkurë', 'E enjte', 'E premte', 'E shtunë'],
};
const months = {
  mk: [
    'јануари',
    'февруари',
    'март',
    'април',
    'мај',
    'јуни',
    'јули',
    'август',
    'септември',
    'октомври',
    'ноември',
    'декември',
  ],
  sq: [
    'janar',
    'shkurt',
    'mars',
    'prill',
    'maj',
    'qershor',
    'korrik',
    'gusht',
    'shtator',
    'tetor',
    'nëntor',
    'dhjetor',
  ],
};
export function displayDate(date: Date, lang: Lang, weekday = false) {
  return lang === 'en'
    ? date.toLocaleDateString('en-US', {
        ...(weekday ? { weekday: 'long' } : {}),
        day: 'numeric',
        month: 'long',
      })
    : `${weekday ? weekdays[lang][date.getDay()] + ', ' : ''}${date.getDate()} ${months[lang][date.getMonth()]}`;
}
