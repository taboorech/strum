// Whether a circuit does what the task asks: every goal, each checked for the switch positions it
// is about, plus what must never happen (a short circuit, something burnt).

import { conductorNets, simulate, switchVariables } from './sim';
import type { Goal, Part, SimResult, SwitchState } from './types';

/** Brightness from which a lamp counts as lit, and "at full" for goals that ask for it. */
export const LIT = 0.15;
const FULL = 0.8;

export interface Check {
  /** Per goal, in order: met or not. */
  met: boolean[];
  /** A short circuit in some position of the switches. */
  short: boolean;
  /** Anything else that went wrong regardless of the goals: something burnt or blown. */
  problems: string[];
  solved: boolean;
}

/** Every combination of switch positions. */
export function allStates(parts: Part[]): SwitchState[] {
  const vars = switchVariables(parts);
  const states: SwitchState[] = [];
  for (let mask = 0; mask < 1 << vars.length; mask++) {
    states.push(Object.fromEntries(vars.map((v, i) => [v, (mask & (1 << i)) !== 0])));
  }
  return states;
}

/** Every switch on (two-way switches on side 0), with the given ones changed. */
export function defaultState(parts: Part[], when: SwitchState = {}): SwitchState {
  return { ...Object.fromEntries(switchVariables(parts).map((v) => [v, true])), ...when };
}

export function checkCircuit(parts: Part[], goals: Goal[]): Check {
  const cache = new Map<string, SimResult>();
  const sim = (state: SwitchState) => {
    const k = JSON.stringify(Object.entries(state).sort());
    let r = cache.get(k);
    if (!r) {
      r = simulate(parts, state);
      cache.set(k, r);
    }
    return r;
  };
  const byId = new Map(parts.map((p) => [p.id, p]));
  const lit = (r: SimResult, id: string, full = false) => {
    const s = r.parts[id];
    return s !== undefined && !s.burnt && s.brightness >= (full ? FULL : LIT);
  };
  const states = allStates(parts);

  const met = goals.map((goal) => {
    switch (goal.kind) {
      case 'lit':
        return lit(sim(defaultState(parts, goal.when)), goal.part, goal.full);
      case 'dark': {
        const s = sim(defaultState(parts, goal.when)).parts[goal.part];
        return s !== undefined && s.brightness < 0.05;
      }
      case 'range': {
        const s = sim(defaultState(parts, goal.when)).parts[goal.part];
        if (!s || s.burnt) return false;
        const value = Math.abs(goal.quantity === 'current' ? s.current : s.voltage);
        return value >= goal.min && value <= goal.max;
      }
      case 'toggle': {
        const vars = Object.keys(states[0] ?? {});
        if (vars.length === 0) return false;
        let everLit = false;
        for (const state of states) {
          const on = lit(sim(state), goal.part);
          everLit ||= on;
          for (const v of vars) if (lit(sim({ ...state, [v]: !state[v] }), goal.part) === on) return false;
        }
        return everLit;
      }
      case 'controls':
        return states.every((state) => lit(sim(state), goal.part) === (state[goal.switch] ?? false));
      case 'phaseSwitched':
        return states.every((state) => {
          const net = conductorNets(parts, state);
          const r = sim(state);
          return parts.every((p) => p.kind !== 'lamp' || lit(r, p.id) || p.pins.every((pin) => net(pin) !== 'L'));
        });
      case 'wired': {
        const part = byId.get(goal.part);
        if (!part) return false;
        const net = conductorNets(parts, defaultState(parts));
        const [l, n, pe] = part.pins.map(net);
        // L and N of a socket may be either way round; the earth may not.
        const power = part.kind === 'socket' ? (l === 'L' && n === 'N') || (l === 'N' && n === 'L') : l === 'L' && n === 'N';
        return power && (pe === undefined || pe === 'PE');
      }
      case 'colors':
        // Not met by an empty board: there must be wires, all of the right colour.
        if (!parts.some((p) => p.kind === 'wire' && p.conductor)) return false;
        return states.every((state) => {
          const net = conductorNets(parts, state);
          return parts.every((p) => {
            if (p.kind !== 'wire' || !p.conductor) return true;
            const carries = net(p.pins[0]);
            return carries === null || carries === p.conductor;
          });
        });
    }
  });

  // Never allowed, in any position of the switches.
  const problems: string[] = [];
  let short = false;
  for (const state of states.length ? states : [{}]) {
    const r = sim(state);
    if (r.short) short = true;
    for (const p of parts) {
      const s = r.parts[p.id];
      if (s?.blown) {
        const text = `${p.label ?? 'Запобіжник'} згорів: забагато струму`;
        if (!problems.includes(text)) problems.push(text);
      }
      if (s?.burnt) {
        const text = `${p.label ?? (p.kind === 'led' ? 'Світлодіод' : 'Лампа')} ${p.kind === 'led' ? 'згорів' : 'перегоріла'} би`;
        if (!problems.includes(text)) problems.push(text);
      }
    }
  }
  return { met, short, problems, solved: goals.length > 0 && met.every(Boolean) && !short && problems.length === 0 };
}

export const SHORT = 'Коротке замикання!';
