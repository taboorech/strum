// The course: branches of units of lessons, each lesson a row of steps.

import type { Puzzle } from '../circuit/types';

export type Branch = 'basics' | 'electronics' | 'electrician';

export type Step =
  /** A short piece of theory, maybe with a live circuit to try. */
  | { type: 'info'; title: string; text: string; circuit?: Puzzle }
  /** Options[0] is the right one; they are shuffled when shown. */
  | { type: 'choice'; q: string; options: string[]; explain: string; circuit?: Puzzle }
  /** A calculation: the answer is a number, accepted within `tolerance` (a share of it, 1 % by default). */
  | { type: 'number'; q: string; answer: number; unit: string; tolerance?: number; explain: string }
  /** Items in the right order; shuffled when shown. */
  | { type: 'order'; q: string; items: string[]; explain: string }
  /** Build or fix a circuit until every goal is met. */
  | { type: 'circuit'; task: string; puzzle: Puzzle; explain?: string };

export interface Lesson {
  id: string;
  title: string;
  steps: Step[];
}

export interface Unit {
  id: string;
  title: string;
  branch: Branch;
  lessons: Lesson[];
}

/** Short ways to write steps. */
export const info = (title: string, text: string, circuit?: Puzzle): Step => ({ type: 'info', title, text, circuit });
export const choice = (q: string, options: string[], explain: string, circuit?: Puzzle): Step => ({ type: 'choice', q, options, explain, circuit });
export const num = (q: string, answer: number, unit: string, explain: string, tolerance?: number): Step => ({
  type: 'number',
  q,
  answer,
  unit,
  explain,
  tolerance,
});
export const order = (q: string, items: string[], explain: string): Step => ({ type: 'order', q, items, explain });
export const build = (task: string, puzzle: Puzzle, explain?: string): Step => ({ type: 'circuit', task, puzzle, explain });
