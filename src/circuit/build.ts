// Short ways to write a circuit in the lessons. Points are 'x,y'; a part's id is its label when
// it has one, so that goals can name it: lamp('2,0', '3,0', 'Л1') → goal { part: 'Л1' }.

import type { Conductor, LedColor, Part, Point, Puzzle, Solution } from './types';

let counter = 0;
const nextId = (prefix: string) => `${prefix}${++counter}`;

export const pt = (s: string): Point => {
  const [x, y] = s.split(',').map(Number);
  return [x, y];
};

interface Common {
  /** The player may take it away. */
  loose?: boolean;
}

function part(kind: Part['kind'], pins: string[], extra: Partial<Part> & Common = {}): Part {
  const { loose, ...rest } = extra;
  return { id: rest.label ?? nextId(kind), kind, pins: pins.map(pt), fixed: !loose, ...rest };
}

/** Wires along a path of points, each step straight: wires('0,0 3,0 3,2'). An id is for one wire. */
export function wires(path: string, extra: { conductor?: Conductor; id?: string } & Common = {}): Part[] {
  const points = path.trim().split(/\s+/).map(pt);
  const out: Part[] = [];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    if (x0 !== x1 && y0 !== y1) throw new Error(`wires: ${path} is not straight`);
    const dx = Math.sign(x1 - x0);
    const dy = Math.sign(y1 - y0);
    for (let x = x0, y = y0; x !== x1 || y !== y1; x += dx, y += dy) {
      out.push(part('wire', [`${x},${y}`, `${x + dx},${y + dy}`], extra));
    }
  }
  return out;
}

/** a is +. */
export const battery = (a: string, b: string, volts = 9, label = 'Б') => part('battery', [a, b], { value: volts, label });
export const resistor = (a: string, b: string, ohms: number, extra: { label?: string; options?: number[] } & Common = {}) =>
  part('resistor', [a, b], { value: ohms, ...extra });
export const lamp = (a: string, b: string, label: string, rating = { volts: 6, watts: 3 }, extra: Common = {}) =>
  part('lamp', [a, b], { label, rating, ...extra });
/** a is the anode (+). */
export const led = (a: string, b: string, label: string, ledColor: LedColor = 'red', extra: Common = {}) =>
  part('led', [a, b], { label, ledColor, ...extra });
export const sw = (a: string, b: string, label: string, closed = false) => part('switch', [a, b], { label, closed });
/** A two-way switch: the common contact goes to `first` on side 0 and to `second` on side 1. */
export const twoWay = (common: string, first: string, second: string, label: string): Part[] => [
  part('switch', [common, first], { id: `${label}a`, label, group: label, side: 0 }),
  part('switch', [common, second], { id: `${label}b`, label: undefined, group: label, side: 1 }),
];
export const fuse = (a: string, b: string, amps: number, label = 'F', options?: number[]) => part('fuse', [a, b], { value: amps, label, options });
export const voltmeter = (a: string, b: string, label = 'V') => part('voltmeter', [a, b], { label });
export const ammeter = (a: string, b: string, label = 'A') => part('ammeter', [a, b], { label });
/** The panel of a flat: L, N, PE in a row. */
export const mains = (l: string, n: string, pe: string) => part('mains', [l, n, pe], { id: 'мережа', value: 230 });
export const socket = (l: string, n: string, pe: string, label = 'Розетка') => part('socket', [l, n, pe], { label });
/** A 230 V lamp. */
export const lamp230 = (a: string, b: string, label: string, watts = 60) => lamp(a, b, label, { volts: 230, watts });

/** Applies a solution to the parts of a puzzle (for "show the answer" and the tests). */
export function solve(p: Puzzle, solution: Solution | undefined = p.solution): Part[] {
  if (!solution) return p.parts;
  const kept = p.parts.filter((x) => !solution.remove?.includes(x.id));
  const valued = kept.map((x) => (solution.values?.[x.id] !== undefined ? { ...x, value: solution.values[x.id] } : x));
  return [...valued, ...(solution.add ?? [])];
}

export function puzzle(w: number, h: number, parts: (Part | Part[])[], rest: Omit<Puzzle, 'w' | 'h' | 'parts'> = {}): Puzzle {
  return { w, h, parts: parts.flat(), ...rest };
}
