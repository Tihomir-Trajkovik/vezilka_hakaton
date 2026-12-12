import type { Lang } from './types';
const labels: Record<string, [string, string]> = {
  Роботика: ['Robotikë', 'Robotics'],
  'Вградени системи и дронови': ['Sisteme të integruara dhe dronë', 'Embedded systems and drones'],
  Музика: ['Muzikë', 'Music'],
  'Развој на игри': ['Zhvillim lojërash', 'Game development'],
  Биоинформатика: ['Bioinformatikë', 'Bioinformatics'],
  Екологија: ['Ekologji', 'Ecology'],
  'Трансформери и LLM': ['Transformers dhe LLM', 'Transformers and LLMs'],
  'Машинско учење и AI': ['Mësimi makinerik dhe AI', 'Machine learning and AI'],
  'Олимписка математика': ['Matematikë olimpike', 'Olympiad mathematics'],
  'Напредни теми надвор од програма': [
    'Tema të avancuara jashtë programit',
    'Advanced topics beyond the curriculum',
  ],
  'Квадратни равенки': ['Ekuacionet kuadratike', 'Quadratic equations'],
  'Циклуси во Python': ['Ciklet në Python', 'Python loops'],
  Фотосинтеза: ['Fotosinteza', 'Photosynthesis'],
};
export function tagLabel(value: string, lang: Lang) {
  return lang === 'mk' ? value : labels[value]?.[lang === 'sq' ? 0 : 1] || value;
}
