// The whole course and the rules of progress: what is open, stars, experience and ranks.

import { BASICS } from './basics';
import { ELECTRICIAN } from './electrician';
import { ELECTRONICS } from './electronics';
import type { Branch, Lesson, Unit } from './types';

export const UNITS: Unit[] = [...BASICS, ...ELECTRONICS, ...ELECTRICIAN];

export const BRANCHES: { id: Branch; title: string; subtitle: string }[] = [
  { id: 'basics', title: 'Основи', subtitle: 'Струм, напруга, опір, закон Ома' },
  { id: 'electronics', title: 'Електроніка', subtitle: 'Діоди, світлодіоди, вимірювання, транзистори' },
  { id: 'electrician', title: 'Електромонтаж', subtitle: 'Проводка, вимикачі, автомати, безпека' },
];

export interface LessonRef {
  lesson: Lesson;
  unit: Unit;
  /** Position in its branch, from 0. */
  index: number;
}

export const LESSONS: LessonRef[] = BRANCHES.flatMap(({ id }) =>
  UNITS.filter((u) => u.branch === id)
    .flatMap((unit) => unit.lessons.map((lesson) => ({ lesson, unit })))
    .map((ref, index) => ({ ...ref, index })),
);

export function lessonById(id: string): LessonRef | undefined {
  return LESSONS.find((r) => r.lesson.id === id);
}

/** Stars by mistakes: none — 3, one or two — 2, more — 1. */
export function starsFor(mistakes: number): 1 | 2 | 3 {
  return mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
}

/** Experience for finishing a lesson: the first time it counts in full, later a little. */
export function lessonXp(stars: number, first: boolean): number {
  return first ? 20 + stars * 5 : 5;
}

/**
 * A lesson is open when the one before it in its branch is done. The two later branches open once
 * every basic lesson is done.
 */
export function isOpen(ref: LessonRef, done: (id: string) => boolean): boolean {
  const branch = LESSONS.filter((r) => r.unit.branch === ref.unit.branch);
  if (ref.index > 0) return done(branch[ref.index - 1].lesson.id);
  if (ref.unit.branch === 'basics') return true;
  return LESSONS.filter((r) => r.unit.branch === 'basics').every((r) => done(r.lesson.id));
}

/** Ranks by experience, as the grades of a working electrician. */
export const RANKS: { xp: number; title: string }[] = [
  { xp: 0, title: 'Новачок' },
  { xp: 60, title: 'Учень' },
  { xp: 150, title: 'Помічник електрика' },
  { xp: 260, title: 'Електромонтер 2-го розряду' },
  { xp: 380, title: 'Електромонтер 3-го розряду' },
  { xp: 520, title: 'Електромонтер 4-го розряду' },
  { xp: 680, title: 'Електромонтер 5-го розряду' },
  { xp: 860, title: 'Електромонтер 6-го розряду' },
  { xp: 1100, title: 'Майстер' },
];

/** The rank for the experience, and how far it is to the next one (0–1). */
export function rankOf(xp: number): { title: string; next: string | null; progress: number; toNext: number } {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i++;
  const next = RANKS[i + 1];
  if (!next) return { title: RANKS[i].title, next: null, progress: 1, toNext: 0 };
  return { title: RANKS[i].title, next: next.title, progress: (xp - RANKS[i].xp) / (next.xp - RANKS[i].xp), toNext: next.xp - xp };
}
