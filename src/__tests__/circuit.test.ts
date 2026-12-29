import { battery, fuse, lamp, lamp230, led, mains, resistor, socket, sw, twoWay, voltmeter, wires, ammeter } from '../circuit/build';
import { checkCircuit } from '../circuit/goals';
import { simulate } from '../circuit/sim';

// A loop on a 2×3 grid: battery on the left (0,0)+ – (0,1)−, the load on the right.
const loop = (...load: ReturnType<typeof lamp>[]) => [battery('0,0', '0,1', 9), ...load];

describe('simulator', () => {
  it('follows Ohm’s law', () => {
    const parts = [battery('0,0', '0,1', 9), wires('0,0 1,0'), resistor('1,0', '1,1', 220, { label: 'R' }), wires('1,1 0,1')].flat();
    const r = simulate(parts);
    expect(r.short).toBe(false);
    expect(r.parts.R.current).toBeCloseTo(9 / 220.02, 4);
    expect(r.parts.R.voltage).toBeCloseTo(9 * 220 / 220.02, 3);
  });

  it('lights a lamp only in a closed loop', () => {
    const open = [loop(), wires('0,0 1,0'), lamp('1,0', '1,1', 'Л1', { volts: 9, watts: 3 })].flat();
    expect(simulate(open).parts['Л1'].brightness).toBeLessThan(0.01);
    const closed = [...open, ...wires('1,1 0,1')];
    expect(simulate(closed).parts['Л1'].brightness).toBeGreaterThan(0.9);
  });

  it('splits the voltage in series and keeps it in parallel', () => {
    const series = [battery('0,0', '0,1', 6), wires('0,0 1,0'), lamp('1,0', '2,0', 'Л1'), wires('2,0 2,1'), lamp('2,1', '1,1', 'Л2'), wires('1,1 0,1')].flat();
    const s = simulate(series);
    expect(Math.abs(s.parts['Л1'].voltage)).toBeCloseTo(3, 1);
    expect(s.parts['Л1'].brightness).toBeCloseTo(0.25, 1);
    const parallel = [battery('0,0', '0,1', 6), wires('0,0 1,0 2,0'), lamp('1,0', '1,1', 'Л1'), lamp('2,0', '2,1', 'Л2'), wires('2,1 1,1 0,1')].flat();
    const p = simulate(parallel);
    expect(Math.abs(p.parts['Л1'].voltage)).toBeCloseTo(6, 1);
    expect(p.parts['Л2'].brightness).toBeGreaterThan(0.9);
  });

  it('burns an LED without a resistor, not with one, and not backwards', () => {
    const bare = [battery('0,0', '0,1', 9), wires('0,0 1,0'), led('1,0', '1,1', 'СД'), wires('1,1 0,1')].flat();
    expect(simulate(bare).parts['СД'].burnt).toBe(true);
    const safe = [battery('0,0', '0,1', 9), wires('0,0 1,0'), resistor('1,0', '2,0', 470), wires('2,0 2,1'), led('2,1', '1,1', 'СД'), wires('1,1 0,1')].flat();
    const r = simulate(safe);
    expect(r.parts['СД'].current).toBeCloseTo((9 - 1.9) / 478.02, 3);
    expect(r.parts['СД'].brightness).toBeGreaterThan(0.5);
    const backwards = [battery('0,0', '0,1', 9), wires('0,0 1,0'), resistor('1,0', '2,0', 470), wires('2,0 2,1'), led('1,1', '2,1', 'СД'), wires('1,1 0,1')].flat();
    expect(simulate(backwards).parts['СД'].brightness).toBe(0);
  });

  it('finds a short circuit, and a fuse blows on it', () => {
    const short = [battery('0,0', '0,1'), wires('0,0 1,0 1,1 0,1')].flat();
    expect(simulate(short).short).toBe(true);
    const fused = [battery('0,0', '0,1'), fuse('0,0', '1,0', 1), wires('1,0 1,1 0,1')].flat();
    const r = simulate(fused);
    expect(r.short).toBe(false);
    expect(r.parts.F.blown).toBe(true);
  });

  it('reads a voltmeter and an ammeter', () => {
    const parts = [battery('0,0', '0,2', 12), ammeter('0,0', '1,0'), resistor('1,0', '1,1', 1000), resistor('1,1', '1,2', 1000), wires('1,2 0,2'), voltmeter('1,1', '2,1'), wires('2,1 2,2 1,2')].flat();
    const r = simulate(parts);
    expect(r.parts.V.voltage).toBeCloseTo(6, 1);
    expect(r.parts.A.current).toBeCloseTo(0.006, 4);
  });
});

describe('goals', () => {
  it('a switch in the phase, and colours', () => {
    // Panel at x=0: L (0,0), N (0,1), PE (0,2). Lamp at the right, switch in L or in N.
    const base = [mains('0,0', '0,1', '0,2'), lamp230('3,0', '3,1', 'Л1')];
    const inPhase = [...base, ...wires('0,0 1,0', { conductor: 'L' }), sw('1,0', '2,0', 'К1'), ...wires('2,0 3,0', { conductor: 'L' }), ...wires('3,1 0,1', { conductor: 'N' })];
    const goals = [
      { kind: 'toggle' as const, part: 'Л1', text: '' },
      { kind: 'phaseSwitched' as const, text: '' },
      { kind: 'colors' as const, text: '' },
    ];
    expect(checkCircuit(inPhase, goals)).toEqual({ met: [true, true, true], short: false, problems: [], solved: true });
    const inNeutral = [...base, ...wires('0,0 1,0 2,0 3,0', { conductor: 'L' }), ...wires('3,1 2,1', { conductor: 'N' }), sw('2,1', '1,1', 'К1'), ...wires('1,1 0,1', { conductor: 'N' })];
    expect(checkCircuit(inNeutral, goals).met).toEqual([true, false, true]);
    const wrongColour = inPhase.map((p) => (p.kind === 'wire' && p.conductor === 'N' ? { ...p, conductor: 'L' as const } : p));
    expect(checkCircuit(wrongColour, goals).met[2]).toBe(false);
  });

  it('a socket wired with earth', () => {
    const parts = [mains('0,0', '0,1', '0,2'), socket('2,0', '2,1', '2,2'), wires('0,0 1,0 2,0'), wires('0,1 1,1 2,1'), wires('0,2 1,2 2,2')].flat();
    const goal = { kind: 'wired' as const, part: 'Розетка', text: '' };
    expect(checkCircuit(parts, [goal]).solved).toBe(true);
    expect(checkCircuit(parts.slice(0, -2), [goal]).solved).toBe(false);
  });

  it('a lamp from two places', () => {
    // Travellers on rows 1 and 3 between two-way switches with commons at (2,2) and (4,2).
    const parts = [
      mains('0,2', '0,3', '0,4'),
      wires('0,2 2,2'),
      twoWay('2,2', '2,1', '2,3', 'П1'),
      wires('2,1 4,1'),
      wires('2,3 4,3'),
      twoWay('4,2', '4,1', '4,3', 'П2'),
      wires('4,2 5,2'),
      lamp230('5,2', '5,3', 'Л1'),
      wires('5,3 5,5 1,5 1,3 0,3'),
    ].flat();
    const goals = [
      { kind: 'toggle' as const, part: 'Л1', text: '' },
      { kind: 'phaseSwitched' as const, text: '' },
    ];
    expect(checkCircuit(parts, goals).met).toEqual([true, true]);
    // One traveller missing: one switch works only in one position of the other.
    const broken = parts.filter((p) => !(p.kind === 'wire' && p.pins[0][1] === 3 && p.pins[1][1] === 3 && p.pins[0][0] >= 2));
    expect(checkCircuit(broken, goals).met[0]).toBe(false);
  });
});
