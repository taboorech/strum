// The circuit simulator: direct current (the 230 V mains is taken by its effective value).
//
// Points joined by wires and closed switches are one node. Every other part is a conductance
// between two nodes, sources with their internal resistance included (nodal analysis):
//   G · V = I, solved by Gaussian elimination.
// LEDs conduct only forward and above their threshold, which is found by trying: assume, solve,
// correct. Then lamps and LEDs that get too much burn out and fuses that carry too much blow, and
// it is solved again without them.

import type { Part, PartResult, Point, SimResult, SwitchState } from './types';

/** Internal resistance of a battery and of the mains, ohms. */
const BATTERY_R = 0.02;
const MAINS_R = 0.05;
/** Fuses and ammeters: almost a wire, but their current can be measured. */
const SMALL_R = 0.01;
/** Voltmeters and anything that hangs in the air: almost nothing flows. */
const G_MIN = 1e-9;
const VOLTMETER_G = 1e-7;
/** LED: forward voltage by colour; resistance when it conducts; most it takes, amperes. */
export const LED_VF = { red: 1.9, green: 2.1, blue: 3.0 } as const;
const LED_R = 8;
const LED_FULL = 0.02;
const LED_BURN = 0.045;
/** A lamp lights from this part of its power and burns out above this many times it. */
const LAMP_BURN = 2.2;

export const key = (p: Point) => `${p[0]},${p[1]}`;

/** Whether a switch part is closed in the given positions. */
export function isClosed(part: Part, state: SwitchState): boolean {
  if (part.group !== undefined) {
    const v = state[part.group] ?? true;
    return part.side === 1 ? !v : v;
  }
  return state[part.id] ?? part.closed ?? false;
}

/** The ids of the switches and two-way groups, each once, in order. */
export function switchVariables(parts: Part[]): string[] {
  const out: string[] = [];
  for (const p of parts) {
    if (p.kind !== 'switch') continue;
    const v = p.group ?? p.id;
    if (!out.includes(v)) out.push(v);
  }
  return out;
}

/** Lamp's resistance from its rating. */
export function lampResistance(part: Part): number {
  const { volts, watts } = part.rating ?? { volts: 6, watts: 3 };
  return (volts * volts) / watts;
}

class UnionFind {
  private parent = new Map<string, string>();
  find(a: string): string {
    let root = a;
    while (this.parent.has(root) && this.parent.get(root) !== root) root = this.parent.get(root)!;
    if (!this.parent.has(a)) this.parent.set(a, a);
    // Path compression.
    let node = a;
    while (node !== root) {
      const next = this.parent.get(node)!;
      this.parent.set(node, root);
      node = next;
    }
    return root;
  }
  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

/** Parts that join their points into one node: no resistance at all. */
function joins(part: Part, state: SwitchState): boolean {
  return part.kind === 'wire' || (part.kind === 'switch' && isClosed(part, state));
}

/** The two pins of a source: + and −. */
function sourcePins(part: Part): [Point, Point] | null {
  if (part.kind === 'battery' || part.kind === 'mains') return [part.pins[0], part.pins[1]];
  return null;
}

/**
 * Nodes of the conductors: points joined by wires and closed switches, and, if `withSmall`, fuses
 * and ammeters too. The mains' PE is joined to its N, as at the entrance of a building.
 */
function joinNodes(parts: Part[], state: SwitchState, out: Set<string>, withSmall: boolean): UnionFind {
  const uf = new UnionFind();
  for (const part of parts) {
    for (const pin of part.pins) uf.find(key(pin));
    const small = (part.kind === 'fuse' && !out.has(part.id)) || part.kind === 'ammeter';
    if (joins(part, state) || (withSmall && small)) uf.union(key(part.pins[0]), key(part.pins[1]));
    if (part.kind === 'mains') uf.union(key(part.pins[2]), key(part.pins[1]));
  }
  return uf;
}

function shorted(parts: Part[], state: SwitchState, out: Set<string>): boolean {
  const uf = joinNodes(parts, state, out, true);
  return parts.some((p) => {
    const pins = sourcePins(p);
    return pins !== null && uf.find(key(pins[0])) === uf.find(key(pins[1]));
  });
}

/** Solves A x = b in place (Gaussian elimination with partial pivoting). */
function solve(a: number[][], b: number[]): number[] {
  const n = b.length;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    [b[col], b[pivot]] = [b[pivot], b[col]];
    const d = a[col][col];
    if (Math.abs(d) < 1e-18) continue;
    for (let r = col + 1; r < n; r++) {
      const f = a[r][col] / d;
      if (f === 0) continue;
      for (let c = col; c < n; c++) a[r][c] -= f * a[col][c];
      b[r] -= f * b[col];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r];
    for (let c = r + 1; c < n; c++) s -= a[r][c] * x[c];
    x[r] = Math.abs(a[r][r]) < 1e-18 ? 0 : s / a[r][r];
  }
  return x;
}

const DARK: PartResult = { current: 0, voltage: 0, brightness: 0, burnt: false, blown: false };

export function simulate(parts: Part[], state: SwitchState = {}): SimResult {
  // Blown fuses and burnt lamps are taken out one at a time, and the circuit solved again.
  const out = new Set<string>();
  const burnt = new Set<string>();
  const blown = new Set<string>();

  // A short circuit blows a fuse on its way, if there is one; otherwise it stays.
  for (let guard = 0; guard < 20 && shorted(parts, state, out); guard++) {
    const fuse = parts.find((p) => p.kind === 'fuse' && !out.has(p.id) && !shorted(parts, state, new Set([...out, p.id])));
    const anyFuse = fuse ?? parts.find((p) => p.kind === 'fuse' && !out.has(p.id));
    if (!anyFuse) break;
    out.add(anyFuse.id);
    blown.add(anyFuse.id);
  }
  if (shorted(parts, state, out)) {
    const results: Record<string, PartResult> = {};
    for (const p of parts) results[p.id] = { ...DARK, blown: blown.has(p.id) };
    return { short: true, parts: results, voltageAt: () => 0, live: new Set() };
  }

  for (let round = 0; round < 12; round++) {
    const result = solveOnce(parts, state, out);
    let changed = false;
    for (const p of parts) {
      const r = result.parts[p.id];
      if (p.kind === 'fuse' && !out.has(p.id) && Math.abs(r.current) > (p.value ?? 1)) {
        out.add(p.id);
        blown.add(p.id);
        changed = true;
      } else if ((p.kind === 'lamp' || p.kind === 'led') && !out.has(p.id) && r.burnt) {
        out.add(p.id);
        burnt.add(p.id);
        changed = true;
      }
    }
    if (!changed) {
      for (const id of burnt) result.parts[id] = { ...result.parts[id], burnt: true, brightness: 0 };
      for (const id of blown) result.parts[id] = { ...result.parts[id], blown: true };
      return result;
    }
  }
  return solveOnce(parts, state, out);
}

/** One solution with the given parts taken out (burnt, blown). */
function solveOnce(parts: Part[], state: SwitchState, out: Set<string>): SimResult {
  const uf = joinNodes(parts, state, out, false);
  const sources = parts.filter((p) => sourcePins(p) !== null);
  const results: Record<string, PartResult> = {};
  for (const p of parts) results[p.id] = { ...DARK };
  if (sources.length === 0) return { short: false, parts: results, voltageAt: () => 0, live: new Set() };

  // Node numbers; the − of the first source is the reference, 0 volts, and has no number.
  const ground = uf.find(key(sourcePins(sources[0])![1]));
  const index = new Map<string, number>();
  for (const p of parts) {
    for (const pin of p.pins) {
      const root = uf.find(key(pin));
      if (root !== ground && !index.has(root)) index.set(root, index.size);
    }
  }
  const n = index.size;
  const node = (p: Point) => {
    const root = uf.find(key(p));
    return root === ground ? -1 : index.get(root)!;
  };

  // LEDs: conducting or not, corrected until it agrees with the solution.
  const ledOn = new Map<string, boolean>();
  let v = new Array<number>(n).fill(0);
  const at = (p: Point) => {
    const i = node(p);
    return i < 0 ? 0 : v[i];
  };

  for (let iteration = 0; iteration < 30; iteration++) {
    const g = Array.from({ length: n }, () => new Array<number>(n).fill(0));
    const rhs = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) g[i][i] += G_MIN;
    // Conductance between a and b, with a source of `push` volts from b to a in series.
    const stamp = (a: Point, b: Point, cond: number, push = 0) => {
      const i = node(a);
      const j = node(b);
      if (i >= 0) {
        g[i][i] += cond;
        rhs[i] += cond * push;
      }
      if (j >= 0) {
        g[j][j] += cond;
        rhs[j] -= cond * push;
      }
      if (i >= 0 && j >= 0) {
        g[i][j] -= cond;
        g[j][i] -= cond;
      }
    };
    for (const p of parts) {
      if (out.has(p.id)) continue;
      const [a, b] = p.pins;
      switch (p.kind) {
        case 'battery':
          stamp(a, b, 1 / BATTERY_R, p.value ?? 9);
          break;
        case 'mains':
          stamp(a, b, 1 / MAINS_R, p.value ?? 230);
          break;
        case 'resistor':
          stamp(a, b, 1 / Math.max(p.value ?? 100, 1e-3));
          break;
        case 'lamp':
          stamp(a, b, 1 / lampResistance(p));
          break;
        case 'led':
          if (ledOn.get(p.id)) stamp(a, b, 1 / LED_R, LED_VF[p.ledColor ?? 'red']);
          else stamp(a, b, G_MIN);
          break;
        case 'fuse':
        case 'ammeter':
          stamp(a, b, 1 / SMALL_R);
          break;
        case 'voltmeter':
          stamp(a, b, VOLTMETER_G);
          break;
      }
    }
    v = solve(g, rhs);
    let changed = false;
    for (const p of parts) {
      if (p.kind !== 'led' || out.has(p.id)) continue;
      const vf = LED_VF[p.ledColor ?? 'red'];
      const drop = at(p.pins[0]) - at(p.pins[1]);
      const on = ledOn.get(p.id) ?? false;
      if (!on && drop > vf + 1e-6) {
        ledOn.set(p.id, true);
        changed = true;
      } else if (on && drop < vf - 1e-6) {
        ledOn.set(p.id, false);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const flow = new Map<string, number>();
  const addFlow = (p: Point, amps: number) => {
    const root = uf.find(key(p));
    flow.set(root, (flow.get(root) ?? 0) + Math.abs(amps));
  };
  for (const p of parts) {
    // Wires and switches have no current of their own here (their points are one node).
    if (out.has(p.id) || p.kind === 'wire' || p.kind === 'switch' || p.kind === 'socket') continue;
    const [a, b] = p.pins;
    const drop = at(a) - at(b);
    let current = 0;
    let brightness = 0;
    let isBurnt = false;
    switch (p.kind) {
      case 'battery':
        current = (1 / BATTERY_R) * ((p.value ?? 9) - drop);
        break;
      case 'mains':
        current = (1 / MAINS_R) * ((p.value ?? 230) - drop);
        break;
      case 'resistor':
        current = drop / Math.max(p.value ?? 100, 1e-3);
        break;
      case 'lamp': {
        const r = lampResistance(p);
        current = drop / r;
        const ratio = (drop * drop) / r / (p.rating?.watts ?? 3);
        brightness = Math.min(1, ratio);
        isBurnt = ratio > LAMP_BURN;
        break;
      }
      case 'led': {
        const vf = LED_VF[p.ledColor ?? 'red'];
        current = ledOn.get(p.id) ? (drop - vf) / LED_R : 0;
        brightness = current > 0.001 ? Math.min(1, current / LED_FULL) : 0;
        isBurnt = current > LED_BURN;
        break;
      }
      case 'fuse':
      case 'ammeter':
        current = drop / SMALL_R;
        break;
      case 'voltmeter':
        current = drop * VOLTMETER_G;
        break;
    }
    results[p.id] = { current, voltage: drop, brightness, burnt: isBurnt, blown: false };
    if (p.kind !== 'voltmeter' && Math.abs(current) > 1e-3) {
      addFlow(a, current);
      addFlow(b, current);
    }
  }

  const live = new Set<string>();
  for (const p of parts) for (const pin of p.pins) if ((flow.get(uf.find(key(pin))) ?? 0) > 1e-3) live.add(key(pin));
  return { short: false, parts: results, voltageAt: (p) => at(p), live };
}

/**
 * Wiring nets, by what they are joined to: points joined by wires, closed switches and fuses (no
 * loads), named after the mains pin among them.
 */
export function conductorNets(parts: Part[], state: SwitchState): (p: Point) => 'L' | 'N' | 'PE' | null {
  const uf = new UnionFind();
  for (const part of parts) {
    for (const pin of part.pins) uf.find(key(pin));
    if (joins(part, state) || part.kind === 'fuse') uf.union(key(part.pins[0]), key(part.pins[1]));
  }
  const names = new Map<string, 'L' | 'N' | 'PE'>();
  for (const part of parts) {
    if (part.kind !== 'mains') continue;
    names.set(uf.find(key(part.pins[0])), 'L');
    names.set(uf.find(key(part.pins[1])), 'N');
    names.set(uf.find(key(part.pins[2])), 'PE');
  }
  return (p) => names.get(uf.find(key(p))) ?? null;
}
