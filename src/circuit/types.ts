// What a circuit is made of. A circuit lies on a grid of points; most parts sit on the edge between
// two neighbouring points, like a wire. The mains panel and the socket take three points in a row.

/** [x, y] of a grid point; x to the right, y down. */
export type Point = [number, number];

export type PartKind =
  | 'wire'
  | 'battery'
  | 'resistor'
  | 'lamp'
  | 'led'
  | 'switch'
  | 'fuse'
  | 'voltmeter'
  | 'ammeter'
  | 'mains'
  | 'socket';

/** Wire colours of the 230 V wiring: phase, neutral, protective earth. */
export type Conductor = 'L' | 'N' | 'PE';

export type LedColor = 'red' | 'green' | 'blue';

export interface Part {
  id: string;
  kind: PartKind;
  /**
   * Edge parts: [a, b]. Battery: a is +. LED: a is the anode. Mains: L, N, PE. Socket: L, N, PE.
   */
  pins: Point[];
  /** Battery and mains: volts. Resistor: ohms. Fuse: amperes it stands. */
  value?: number;
  /** Values a tap on the part goes through (a resistor to pick). */
  options?: number[];
  /** Lamp: rated volts and watts. */
  rating?: { volts: number; watts: number };
  ledColor?: LedColor;
  /** Switch: closed now. */
  closed?: boolean;
  /**
   * Two-way switch: its two contacts are two switch parts with the same group, side 0 and 1.
   * Exactly one of them is closed; a tap on either flips both.
   */
  group?: string;
  side?: 0 | 1;
  /** Wire: what it carries, by colour. */
  conductor?: Conductor;
  /** Shown next to the part: "Л1", "К1". */
  label?: string;
  /** Part of the task: the player cannot take it away. */
  fixed?: boolean;
}

/** Positions of the switches: by switch id or two-way group, closed or not (side 0 closed). */
export type SwitchState = Record<string, boolean>;

/** How a part is doing in a simulation. */
export interface PartResult {
  /** Amperes through the part, from pin a to pin b (for sources: out of +). */
  current: number;
  /** Volts between pin a and pin b. */
  voltage: number;
  /** Lamps and LEDs: 0 dark … 1 full. */
  brightness: number;
  /** A lamp or LED got too much and would burn out. */
  burnt: boolean;
  /** A fuse that blew. */
  blown: boolean;
}

export interface SimResult {
  /** A source is connected to itself by wires alone. */
  short: boolean;
  parts: Record<string, PartResult>;
  /** Volts at a grid point, against the − of the first source (N of the mains). */
  voltageAt: (p: Point) => number;
  /** Points that carry current: on a wire of a working loop. For drawing. */
  live: Set<string>;
}

/** Something the player has to achieve. Each is checked for the switch positions it names. */
export type Goal =
  | { kind: 'lit'; part: string; when?: SwitchState; full?: boolean; text: string }
  | { kind: 'dark'; part: string; when?: SwitchState; text: string }
  /** Every switch, in any position of the others, turns the part on or off. */
  | { kind: 'toggle'; part: string; text: string }
  /** This switch alone decides: the part is lit exactly when it is on, whatever the others. */
  | { kind: 'controls'; switch: string; part: string; text: string }
  | { kind: 'range'; part: string; quantity: 'current' | 'voltage'; min: number; max: number; when?: SwitchState; text: string }
  /** With every lamp switched off, no lamp has the phase on it. */
  | { kind: 'phaseSwitched'; text: string }
  /** A socket or a lamp gets L, N and PE on the right pins. */
  | { kind: 'wired'; part: string; text: string }
  /** Every wire is of the colour of what it carries. */
  | { kind: 'colors'; text: string };

/** What the player may put on the board. */
export interface Tool {
  kind: PartKind | 'eraser';
  /** How many may be placed; unlimited if not given. */
  count?: number;
  value?: number;
  rating?: { volts: number; watts: number };
  ledColor?: LedColor;
  conductor?: Conductor;
  /** Name and id of the placed part, so that a goal can name it (only with count 1). */
  label?: string;
}

/** What makes a puzzle solved: parts added, loose parts taken away, values picked. */
export interface Solution {
  add?: Part[];
  remove?: string[];
  values?: Record<string, number>;
}

export interface Puzzle {
  /** Size of the grid in points. */
  w: number;
  h: number;
  parts: Part[];
  tools?: Tool[];
  goals?: Goal[];
  hint?: string;
  solution?: Solution;
}
