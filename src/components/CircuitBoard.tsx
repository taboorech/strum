// A circuit drawn on its grid, with the symbols of the parts as on a schematic. Lamps and LEDs glow
// as bright as the simulation says, wires that carry current are highlighted, and a short circuit
// turns them red. Taps between two points go to `onEdge`: that is how wires are laid and switches
// flipped.

import { Platform, Pressable, View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { isClosed, key } from '../circuit/sim';
import type { Part, Point, SimResult, SwitchState } from '../circuit/types';
import { useColors, type Palette } from '../theme';

/** Wire colours of the 230 V wiring. */
export const CONDUCTOR_COLORS = { L: '#9a5b2a', N: '#2f7be6', PE: '#8fc63c' } as const;
const LED_COLORS = { red: '#ff4d4d', green: '#3ddc6a', blue: '#4d9dff' } as const;
const GLOW = '#ffd54a';
/** SVG text is serif in a browser unless told otherwise; on a phone it is the system font. */
const FONT = Platform.OS === 'web' ? 'system-ui, -apple-system, sans-serif' : undefined;

interface Props {
  w: number;
  h: number;
  parts: Part[];
  state: SwitchState;
  result: SimResult;
  /** Drawing width in pixels; the height follows. */
  width: number;
  onEdge?: (a: Point, b: Point) => void;
}

/** "9 В", "220 Ом", "4,7 кОм", "15 мА". */
export function formatValue(value: number, unit: 'V' | 'A' | 'Ω' | 'W'): string {
  const abs = Math.abs(value);
  const names = { V: 'В', A: 'А', Ω: 'Ом', W: 'Вт' };
  const round = (n: number) => String(Number(n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0))).replace('.', ',');
  if (unit === 'Ω' && abs >= 1000) return `${round(abs / 1000)} к${names[unit]}`;
  if ((unit === 'A' || unit === 'V') && abs > 0 && abs < 1) return `${round(abs * 1000)} м${names[unit]}`;
  return `${round(abs)} ${names[unit]}`;
}

/** The words next to a part: its label and value, or what an instrument reads. */
function caption(part: Part, result: SimResult): string {
  const r = result.parts[part.id];
  switch (part.kind) {
    case 'battery':
      return `${formatValue(part.value ?? 9, 'V')}`;
    case 'resistor':
      return [part.label, formatValue(part.value ?? 100, 'Ω')].filter(Boolean).join(' ');
    case 'voltmeter':
      return formatValue(r?.voltage ?? 0, 'V');
    case 'ammeter':
      return formatValue(r?.current ?? 0, 'A');
    case 'fuse':
      return `${part.label ?? ''} ${formatValue(part.value ?? 1, 'A')}`.trim();
    case 'wire':
      return '';
    default:
      return part.label ?? '';
  }
}

export function CircuitBoard({ w, h, parts, state, result, width, onEdge }: Props) {
  const colors = useColors();
  const s = width / w;
  const m = s / 2;
  const height = s * h;
  const at = ([x, y]: Point): [number, number] => [m + x * s, m + y * s];

  // Points inside the panel and the socket take no wires between them.
  const blocked = new Set<string>();
  const blockPoints = new Set<string>();
  for (const p of parts) {
    if (p.pins.length !== 3) continue;
    p.pins.forEach((pin) => blockPoints.add(key(pin)));
    for (let i = 1; i < 3; i++) blocked.add(edgeKey(p.pins[i - 1], p.pins[i]));
  }
  // Solder dots where three or more parts meet.
  const meets = new Map<string, number>();
  for (const p of parts) if (p.pins.length === 2) for (const pin of p.pins) meets.set(key(pin), (meets.get(key(pin)) ?? 0) + 1);

  const edges: [Point, Point][] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x + 1 < w) edges.push([[x, y], [x + 1, y]]);
      if (y + 1 < h) edges.push([[x, y], [x, y + 1]]);
    }
  }

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        {/* The grid. */}
        {Array.from({ length: w * h }, (_, i) => {
          const p: Point = [i % w, Math.floor(i / w)];
          if (blockPoints.has(key(p))) return null;
          const [cx, cy] = at(p);
          return <Circle key={i} cx={cx} cy={cy} r={2.5} fill={colors.muted} opacity={0.35} />;
        })}
        {parts.map((p) => (p.pins.length === 3 ? <Block key={p.id} part={p} s={s} at={at} colors={colors} right={p.pins[0][0] === w - 1} /> : null))}
        {parts.map((p) =>
          p.pins.length === 2 ? <EdgePart key={p.id} part={p} s={s} at={at} colors={colors} state={state} result={result} /> : null,
        )}
        {[...meets].map(([k, count]) => {
          if (count < 3 || blockPoints.has(k)) return null;
          const [x, y] = k.split(',').map(Number);
          const [cx, cy] = at([x, y]);
          return <Circle key={`j${k}`} cx={cx} cy={cy} r={4.5} fill={result.short ? colors.bad : result.live.has(k) ? GLOW : colors.text} />;
        })}
        {parts.map((p) => {
          const text = p.pins.length === 2 ? caption(p, result) : '';
          if (!text) return null;
          const [ax, ay] = at(p.pins[0]);
          const [bx, by] = at(p.pins[1]);
          const horizontal = ay === by;
          const [x, y] = [(ax + bx) / 2, (ay + by) / 2];
          // Above a horizontal part (below on the top row), right of a vertical one (left at the right edge).
          const top = p.pins[0][1] === 0;
          const right = Math.max(p.pins[0][0], p.pins[1][0]) === w - 1;
          return (
            <SvgText
              fontFamily={FONT}
              key={`t${p.id}`}
              x={horizontal ? x : right ? x - s * 0.3 : x + s * 0.3}
              y={horizontal ? (top ? y + s * 0.42 : y - s * 0.3) : y + 4}
              fontSize={Math.max(11, s * 0.2)}
              fontWeight="700"
              fill={p.kind === 'voltmeter' || p.kind === 'ammeter' ? colors.accent : colors.text}
              textAnchor={horizontal ? 'middle' : right ? 'end' : 'start'}
            >
              {text}
            </SvgText>
          );
        })}
      </Svg>
      {onEdge &&
        edges.map(([a, b]) => {
          if (blocked.has(edgeKey(a, b))) return null;
          const [ax, ay] = at(a);
          const horizontal = a[1] === b[1];
          const long = s * 0.84;
          const thick = s * 0.56;
          return (
            <Pressable
              key={edgeKey(a, b)}
              onPress={() => onEdge(a, b)}
              accessibilityRole="button"
              accessibilityLabel={`Між ${a.join(',')} і ${b.join(',')}`}
              style={{
                position: 'absolute',
                left: horizontal ? ax + (s - long) / 2 : ax - thick / 2,
                top: horizontal ? ay - thick / 2 : ay + (s - long) / 2,
                width: horizontal ? long : thick,
                height: horizontal ? thick : long,
              }}
            />
          );
        })}
    </View>
  );
}

export function edgeKey(a: Point, b: Point): string {
  const [p, q] = key(a) < key(b) ? [a, b] : [b, a];
  return `${key(p)}|${key(q)}`;
}

interface PartProps {
  part: Part;
  s: number;
  at: (p: Point) => [number, number];
  colors: Palette;
}

/** A part between two points, drawn along the x axis from 0 to s and turned into place. */
function EdgePart({ part, s, at, colors, state, result }: PartProps & { state: SwitchState; result: SimResult }) {
  const [ax, ay] = at(part.pins[0]);
  const [bx, by] = at(part.pins[1]);
  const angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  const c = s / 2;
  const r = result.parts[part.id];
  const live = result.live.has(key(part.pins[0])) && result.live.has(key(part.pins[1]));
  const ink = colors.text;
  const wireColor = result.short ? colors.bad : part.conductor ? CONDUCTOR_COLORS[part.conductor] : live ? GLOW : ink;
  const lead = (from: number, to: number) => <Line x1={from} y1={0} x2={to} y2={0} stroke={result.short ? colors.bad : ink} strokeWidth={3} />;

  let body: React.ReactNode;
  switch (part.kind) {
    case 'wire':
      body = <Line x1={0} y1={0} x2={s} y2={0} stroke={wireColor} strokeWidth={part.conductor ? 6 : 4} strokeLinecap="round" />;
      break;
    case 'battery': {
      const gap = s * 0.07;
      body = (
        <>
          {lead(0, c - gap)}
          {lead(c + gap, s)}
          <Line x1={c - gap} y1={-s * 0.2} x2={c - gap} y2={s * 0.2} stroke={ink} strokeWidth={3} />
          <Line x1={c + gap} y1={-s * 0.11} x2={c + gap} y2={s * 0.11} stroke={ink} strokeWidth={7} />
          {/* + beside the long plate. */}
          <Line x1={c - gap - s * 0.17} y1={-s * 0.2} x2={c - gap - s * 0.07} y2={-s * 0.2} stroke={colors.bad} strokeWidth={2.5} />
          <Line x1={c - gap - s * 0.12} y1={-s * 0.25} x2={c - gap - s * 0.12} y2={-s * 0.15} stroke={colors.bad} strokeWidth={2.5} />
        </>
      );
      break;
    }
    case 'resistor':
      body = (
        <>
          {lead(0, c - s * 0.22)}
          {lead(c + s * 0.22, s)}
          <Rect x={c - s * 0.22} y={-s * 0.09} width={s * 0.44} height={s * 0.18} fill={colors.bg} stroke={ink} strokeWidth={3} />
          {part.options && <Circle cx={c} cy={0} r={3} fill={colors.accent} />}
        </>
      );
      break;
    case 'lamp': {
      const rr = s * 0.2;
      const d = rr * 0.7;
      const glow = r?.burnt ? 0 : (r?.brightness ?? 0);
      body = (
        <>
          {lead(0, c - rr)}
          {lead(c + rr, s)}
          {glow > 0.05 && <Circle cx={c} cy={0} r={rr * 1.9} fill={GLOW} opacity={0.3 * glow} />}
          <Circle cx={c} cy={0} r={rr} fill={glow > 0.05 ? GLOW : colors.bg} fillOpacity={glow > 0.05 ? 0.35 + 0.65 * glow : 1} stroke={r?.burnt ? colors.bad : ink} strokeWidth={3} />
          <Line x1={c - d} y1={-d} x2={c + d} y2={d} stroke={r?.burnt ? colors.bad : ink} strokeWidth={2.5} />
          <Line x1={c - d} y1={d} x2={c + d} y2={-d} stroke={r?.burnt ? colors.bad : ink} strokeWidth={2.5} />
        </>
      );
      break;
    }
    case 'led': {
      const color = LED_COLORS[part.ledColor ?? 'red'];
      const glow = r?.burnt ? 0 : (r?.brightness ?? 0);
      const t = s * 0.14;
      body = (
        <>
          {lead(0, c - t)}
          {lead(c + t, s)}
          {glow > 0.05 && <Circle cx={c} cy={0} r={s * 0.32} fill={color} opacity={0.35 * glow} />}
          <Polygon
            points={`${c - t},${-t} ${c - t},${t} ${c + t},0`}
            fill={glow > 0.05 ? color : colors.bg}
            stroke={r?.burnt ? colors.bad : ink}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <Line x1={c + t} y1={-t} x2={c + t} y2={t} stroke={r?.burnt ? colors.bad : ink} strokeWidth={3} />
          {/* Two arrows: it gives light. */}
          <Line x1={c - t * 0.2} y1={-t * 1.3} x2={c + t * 0.5} y2={-t * 2.1} stroke={glow > 0.05 ? color : ink} strokeWidth={2} />
          <Line x1={c + t * 0.5} y1={-t * 1.2} x2={c + t * 1.2} y2={-t * 2} stroke={glow > 0.05 ? color : ink} strokeWidth={2} />
        </>
      );
      break;
    }
    case 'switch': {
      const closed = isClosed(part, state);
      const k = s * 0.2;
      body = (
        <>
          {lead(0, c - k)}
          {lead(c + k, s)}
          <Circle cx={c - k} cy={0} r={3.5} fill={ink} />
          <Circle cx={c + k} cy={0} r={3.5} fill={ink} />
          <Line
            x1={c - k}
            y1={0}
            x2={closed ? c + k : c + k * 0.75}
            y2={closed ? 0 : -k * 1.1}
            stroke={part.group ? colors.accentAlt : colors.accent}
            strokeWidth={4}
            strokeLinecap="round"
          />
        </>
      );
      break;
    }
    case 'fuse': {
      const k = s * 0.22;
      body = (
        <>
          {lead(0, c - k)}
          {lead(c + k, s)}
          <Rect x={c - k} y={-s * 0.08} width={k * 2} height={s * 0.16} fill={colors.bg} stroke={r?.blown ? colors.bad : ink} strokeWidth={2.5} />
          {r?.blown ? (
            <>
              <Line x1={c - k} y1={0} x2={c - k * 0.25} y2={-s * 0.05} stroke={colors.bad} strokeWidth={2.5} />
              <Line x1={c + k * 0.25} y1={s * 0.05} x2={c + k} y2={0} stroke={colors.bad} strokeWidth={2.5} />
            </>
          ) : (
            <Line x1={c - k} y1={0} x2={c + k} y2={0} stroke={ink} strokeWidth={2.5} />
          )}
        </>
      );
      break;
    }
    case 'voltmeter':
    case 'ammeter': {
      const rr = s * 0.2;
      body = (
        <>
          {lead(0, c - rr)}
          {lead(c + rr, s)}
          <Circle cx={c} cy={0} r={rr} fill={colors.bg} stroke={colors.accent} strokeWidth={3} />
        </>
      );
      break;
    }
    default:
      body = null;
  }

  // The letter of an instrument is drawn upright, outside the turned group.
  const letter =
    part.kind === 'voltmeter' || part.kind === 'ammeter' ? (
      <SvgText fontFamily={FONT} x={(ax + bx) / 2} y={(ay + by) / 2 + s * 0.08} fontSize={s * 0.22} fontWeight="800" fill={colors.accent} textAnchor="middle">
        {part.kind === 'voltmeter' ? 'V' : 'A'}
      </SvgText>
    ) : null;

  return (
    <>
      <G transform={`translate(${ax} ${ay}) rotate(${angle})`}>{body}</G>
      {letter}
    </>
  );
}

/** The mains panel or a socket: a box around three pins, each with its name and colour. */
function Block({ part, s, at, colors, right }: PartProps & { right: boolean }) {
  const points = part.pins.map(at);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const pad = s * 0.3;
  const vertical = xs[0] === xs[1];
  // Vertical: the names stand on the side away from the wires (left, or right at the right edge),
  // so the box is wider there.
  const wide = s * 0.45;
  const [x0, x1, y0, y1] = [
    Math.min(...xs) - (vertical && !right ? wide : pad),
    Math.max(...xs) + (vertical && right ? wide : pad),
    Math.min(...ys) - pad,
    Math.max(...ys) + pad,
  ];
  const names = ['L', 'N', 'PE'] as const;
  const title = part.kind === 'mains' ? '230 В' : (part.label ?? 'Розетка');
  return (
    <>
      <Rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx={10} fill={colors.card} stroke={part.kind === 'mains' ? colors.highlight : colors.muted} strokeWidth={2} />
      {points.map(([x, y], i) => (
        <G key={i}>
          <Circle cx={x} cy={y} r={6} fill={CONDUCTOR_COLORS[names[i]]} stroke={colors.text} strokeWidth={1.5} />
          <SvgText
              fontFamily={FONT}
            x={vertical ? (right ? x + 10 : x - 10) : x}
            y={vertical ? y + 4 : y + (part.kind === 'mains' ? -10 : 18)}
            fontSize={Math.max(10, s * 0.17)}
            fontWeight="800"
            fill={colors.text}
            textAnchor={vertical ? (right ? 'start' : 'end') : 'middle'}
          >
            {names[i]}
          </SvgText>
        </G>
      ))}
      <SvgText
              fontFamily={FONT}
        x={vertical ? (x0 + x1) / 2 : (x0 + x1) / 2}
        y={vertical ? y0 - 6 : part.kind === 'mains' ? y1 + 14 : y0 - 6}
        fontSize={Math.max(10, s * 0.18)}
        fontWeight="800"
        fill={part.kind === 'mains' ? colors.highlight : colors.muted}
        textAnchor="middle"
      >
        {title}
      </SvgText>
    </>
  );
}
