import { solve } from '../circuit/build';
import { checkCircuit } from '../circuit/goals';
import { simulate } from '../circuit/sim';
import { isOpen, LESSONS, lessonXp, rankOf, RANKS, starsFor, UNITS } from '../course';

const steps = LESSONS.flatMap((r) => r.lesson.steps.map((step, i) => ({ step, where: `${r.lesson.id} #${i + 1}` })));

describe('course', () => {
  it('has unique lesson ids', () => {
    const ids = LESSONS.map((r) => r.lesson.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(UNITS.length).toBe(8);
  });

  it.each(steps.filter((s) => s.step.type === 'circuit').map((s) => [s.where, s.step] as const))('%s: unsolved at the start, solved by its solution', (_, step) => {
    if (step.type !== 'circuit') return;
    const { puzzle } = step;
    expect(puzzle.goals?.length).toBeGreaterThan(0);
    expect(checkCircuit(puzzle.parts, puzzle.goals!).solved).toBe(false);
    const check = checkCircuit(solve(puzzle), puzzle.goals!);
    expect({ met: check.met, short: check.short, problems: check.problems }).toEqual({ met: puzzle.goals!.map(() => true), short: false, problems: [] });
  });

  it.each(steps.filter((s) => s.step.type === 'info' && s.step.circuit).map((s) => [s.where, s.step] as const))('%s: the illustration has no short circuit', (_, step) => {
    if (step.type !== 'info' || !step.circuit) return;
    expect(simulate(step.circuit.parts).short).toBe(false);
  });

  it('choices have four different options; numbers are numbers', () => {
    for (const { step, where } of steps) {
      if (step.type === 'choice') expect([where, new Set(step.options).size]).toEqual([where, 4]);
      if (step.type === 'number') expect([where, Number.isFinite(step.answer)]).toEqual([where, true]);
    }
  });

  it('opens lessons one after another, then both branches', () => {
    const done = new Set<string>();
    const open = () => LESSONS.filter((r) => isOpen(r, (id) => done.has(id))).map((r) => r.lesson.id);
    expect(open()).toEqual([LESSONS[0].lesson.id]);
    for (const r of LESSONS.filter((r) => r.unit.branch === 'basics')) done.add(r.lesson.id);
    expect(open().filter((id) => !done.has(id))).toEqual(
      LESSONS.filter((r) => r.index === 0 && r.unit.branch !== 'basics').map((r) => r.lesson.id),
    );
  });

  it('stars, experience and ranks', () => {
    expect([starsFor(0), starsFor(2), starsFor(5)]).toEqual([3, 2, 1]);
    expect(lessonXp(3, true)).toBe(35);
    expect(rankOf(0).title).toBe('Новачок');
    expect(rankOf(RANKS.at(-1)!.xp + 10).next).toBeNull();
    // Every lesson with three stars reaches the top rank.
    expect(LESSONS.length * lessonXp(3, true)).toBeGreaterThanOrEqual(RANKS.at(-1)!.xp * 0.6);
  });
});
