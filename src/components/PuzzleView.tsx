// A circuit to play with: the board, the parts the player may lay (wires, resistors…), and the
// goals with a tick each as soon as they are met. Without goals it is a live illustration: the
// switches still switch and the resistors still change.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { solve } from '../circuit/build';
import { checkCircuit, SHORT } from '../circuit/goals';
import { key, simulate, switchVariables } from '../circuit/sim';
import type { Part, Point, Puzzle, SwitchState, Tool } from '../circuit/types';
import { makeStyles, readableOn, useColors } from '../theme';
import { CircuitBoard, CONDUCTOR_COLORS, edgeKey, formatValue } from './CircuitBoard';
import { Icon } from './Icon';

interface Props {
  puzzle: Puzzle;
  /** Called once when every goal is met. */
  onSolved?: () => void;
  /** Offers to show the answer after the hint; called when the player takes it. */
  onReveal?: () => void;
  /** Width available; the screen's width less the margins by default. */
  width?: number;
}

const TOOL_NAMES: Record<string, string> = {
  wire: 'Дріт',
  battery: 'Батарейка',
  resistor: 'Резистор',
  lamp: 'Лампа',
  led: 'Світлодіод',
  switch: 'Вимикач',
  fuse: 'Запобіжник',
  voltmeter: 'Вольтметр',
  ammeter: 'Амперметр',
  eraser: 'Гумка',
};
const CONDUCTOR_NAMES = { L: 'Фаза', N: 'Нуль', PE: 'Земля' } as const;
const LED_NAMES = { red: 'Червоний', green: 'Зелений', blue: 'Синій' } as const;
const LED_SWATCHES = { red: '#ff4d4d', green: '#3ddc6a', blue: '#4d9dff' } as const;

export function toolName(tool: Tool): string {
  if (tool.kind === 'wire' && tool.conductor) return CONDUCTOR_NAMES[tool.conductor];
  if (tool.kind === 'resistor' && tool.value) return formatValue(tool.value, 'Ω');
  if (tool.kind === 'battery' && tool.value) return `${TOOL_NAMES.battery} ${formatValue(tool.value, 'V')}`;
  if (tool.label) return `${TOOL_NAMES[tool.kind]} ${tool.label}`;
  if (tool.kind === 'led' && tool.ledColor) return `${LED_NAMES[tool.ledColor]} СД`;
  return TOOL_NAMES[tool.kind] ?? tool.kind;
}

/** Whether a placed part came from this tool. */
function fromTool(part: Part, tool: Tool): boolean {
  if (part.fixed || part.kind !== tool.kind) return false;
  if (tool.kind === 'wire') return part.conductor === tool.conductor;
  if (tool.kind === 'resistor' || tool.kind === 'battery') return part.value === tool.value;
  return true;
}

let placed = 0;

/** The state of a circuit being built: the parts, the switches and what a tap does. */
export function useCircuit(puzzle: Puzzle) {
  const [parts, setParts] = useState<Part[]>(puzzle.parts);
  const [state, setState] = useState<SwitchState>(() =>
    Object.fromEntries(
      switchVariables(puzzle.parts).map((v) => {
        const part = puzzle.parts.find((p) => p.id === v || p.group === v)!;
        return [v, part.group ? true : (part.closed ?? false)];
      }),
    ),
  );
  // The eraser is not one of the parts: it has its own button (index -1), there whenever the
  // player may lay anything. A puzzle with nothing to lay but the eraser starts with it in hand.
  const tools = (puzzle.tools ?? []).filter((t) => t.kind !== 'eraser');
  const canErase = (puzzle.tools ?? []).length > 0;
  const [toolIndex, setToolIndex] = useState(tools.length ? 0 : -1);
  const [message, setMessage] = useState('');
  const tool: Tool | undefined = toolIndex === -1 ? (canErase ? { kind: 'eraser' } : undefined) : tools[toolIndex];

  const used = (t: Tool) => parts.filter((p) => fromTool(p, t)).length;

  /** After solving: the switches still switch, nothing else changes. */
  const flip = (a: Point, b: Point) => {
    const k = edgeKey(a, b);
    const here = parts.find((p) => p.kind === 'switch' && edgeKey(p.pins[0], p.pins[1]) === k);
    if (here) setState({ ...state, [here.group ?? here.id]: !(state[here.group ?? here.id] ?? false) });
  };

  const tap = (a: Point, b: Point) => {
    setMessage('');
    const k = edgeKey(a, b);
    const here = parts.find((p) => p.pins.length === 2 && edgeKey(p.pins[0], p.pins[1]) === k);
    if (here) {
      if (tool?.kind === 'eraser') {
        if (here.fixed) return setMessage('Ця деталь — частина завдання, її не можна прибрати.');
        return setParts(parts.filter((p) => p !== here));
      }
      if (here.kind === 'switch') {
        const v = here.group ?? here.id;
        return setState({ ...state, [v]: !(state[v] ?? false) });
      }
      if (here.options) {
        const next = here.options[(here.options.indexOf(here.value ?? 0) + 1) % here.options.length];
        return setParts(parts.map((p) => (p === here ? { ...p, value: next } : p)));
      }
      if (here.fixed) return setMessage('Ця деталь — частина завдання, її не можна прибрати.');
      // Turning round what has a direction; taking away the rest.
      if ((here.kind === 'battery' || here.kind === 'led') && tool && fromTool(here, tool)) {
        return setParts(parts.map((p) => (p === here ? { ...p, pins: [p.pins[1], p.pins[0]] } : p)));
      }
      return setParts(parts.filter((p) => p !== here));
    }
    if (!tool || tool.kind === 'eraser') return;
    if (parts.some((p) => p.pins.length === 3 && p.pins.some((pin) => key(pin) === key(a)) && p.pins.some((pin) => key(pin) === key(b)))) return;
    if (tool.count !== undefined && used(tool) >= tool.count) return setMessage(`${toolName(tool)}: більше немає.`);
    const kind = tool.kind;
    const part: Part = {
      id: tool.label ?? `p${++placed}`,
      label: tool.label,
      kind,
      pins: [a, b],
      value: tool.value,
      rating: tool.rating ?? (kind === 'lamp' ? { volts: 6, watts: 3 } : undefined),
      ledColor: tool.ledColor,
      conductor: tool.conductor,
      closed: kind === 'switch' ? true : undefined,
    };
    if (kind === 'switch') setState({ ...state, [part.id]: true });
    setParts([...parts, part]);
  };

  const reset = () => {
    setParts(puzzle.parts);
    setMessage('');
  };

  /** Lays out the answer; what it adds can be taken away again. */
  const reveal = () => {
    const original = new Set(puzzle.parts.map((p) => p.id));
    setParts(solve(puzzle).map((p) => (original.has(p.id) ? p : { ...p, fixed: false })));
    setState(Object.fromEntries(Object.keys(state).map((v) => [v, true])));
    setMessage('');
  };

  return { parts, state, tools, canErase, tool, toolIndex, setToolIndex, used, tap, flip, message, reset, reveal };
}

export function PuzzleView({ puzzle, onSolved, onReveal, width }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const window = useWindowDimensions();
  const boardWidth = Math.min(width ?? window.width - 40, 520);
  const circuit = useCircuit(puzzle);
  const { parts, state, tools, canErase, toolIndex, setToolIndex, used, tap, message } = circuit;
  /** The part chosen before the eraser, to go back to. */
  const lastTool = useRef(0);
  const erasing = toolIndex === -1;
  const toggleEraser = () => {
    if (!erasing) {
      lastTool.current = toolIndex;
      setToolIndex(-1);
    } else if (tools.length) setToolIndex(lastTool.current);
  };
  const result = useMemo(() => simulate(parts, state), [parts, state]);
  const goals = puzzle.goals ?? [];
  const check = useMemo(() => (goals.length ? checkCircuit(parts, goals) : null), [parts, goals]);
  const [hint, setHint] = useState(false);
  const solvedOnce = useRef(false);

  useEffect(() => {
    if (check?.solved && !solvedOnce.current) {
      solvedOnce.current = true;
      onSolved?.();
    }
  }, [check?.solved, onSolved]);

  const solved = check?.solved ?? false;
  const changed = parts !== puzzle.parts;

  return (
    <View style={styles.wrap}>
      <View style={[styles.board, solved && { borderColor: colors.good }]}>
        <CircuitBoard w={puzzle.w} h={puzzle.h} parts={parts} state={state} result={result} width={boardWidth - 16} onEdge={solved && goals.length ? circuit.flip : tap} />
      </View>

      {result.short && (
        <View style={[styles.banner, { backgroundColor: colors.bad }]}>
          <Icon name="flash" size={18} color="#fff" />
          <Text style={styles.bannerText}>Коротке замикання! Струм іде повз навантаження.</Text>
        </View>
      )}
      {message !== '' && <Text style={styles.message}>{message}</Text>}

      {canErase && !solved && (
        <Pressable
          onPress={toggleEraser}
          accessibilityRole="switch"
          accessibilityState={{ checked: erasing }}
          style={[styles.eraser, erasing && { backgroundColor: colors.bad, borderColor: colors.bad }]}
        >
          <Icon name="backspace" size={20} color={erasing ? '#fff' : colors.text} />
          <Text style={[styles.eraserText, erasing && { color: '#fff' }]}>
            {erasing ? 'Гумка: торкнись будь-якої своєї деталі, щоб прибрати' : 'Гумка — прибрати будь-яку деталь'}
          </Text>
        </Pressable>
      )}

      {tools.length > 0 && !solved && (
        // In rows, not a sideways strip: every part is in sight at once.
        <View style={styles.tools}>
          {tools.map((t, i) => {
            const left = t.count !== undefined ? t.count - used(t) : null;
            const active = i === toolIndex;
            return (
              <Pressable
                key={i}
                onPress={() => setToolIndex(i)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={[styles.tool, active && { backgroundColor: colors.accent }]}
              >
                {t.kind === 'wire' && (
                  <View style={[styles.swatch, { backgroundColor: t.conductor ? CONDUCTOR_COLORS[t.conductor] : active ? readableOn(colors.accent) : colors.text }]} />
                )}
                {t.kind === 'led' && t.ledColor && <View style={[styles.dot, { backgroundColor: LED_SWATCHES[t.ledColor] }]} />}
                <Text style={[styles.toolText, active && { color: readableOn(colors.accent) }]}>
                  {toolName(t)}
                  {left !== null ? ` · ${left}` : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {check && (
        <View style={styles.goals}>
          {goals.map((goal, i) => (
            <View key={i} style={styles.goal}>
              <Icon name={check.met[i] ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={check.met[i] ? colors.good : colors.muted} />
              <Text style={[styles.goalText, check.met[i] && { color: colors.good }]}>{goal.text}</Text>
            </View>
          ))}
          {/* A short in the switches' current position already has the banner above. */}
          {[...(check.short && !result.short ? [SHORT] : []), ...check.problems].map((p) => (
            <View key={p} style={styles.goal}>
              <Icon name="warning" size={20} color={colors.bad} />
              <Text style={[styles.goalText, { color: colors.bad }]}>{p}</Text>
            </View>
          ))}
        </View>
      )}

      {!solved && (puzzle.hint || changed) && goals.length > 0 && (
        <View style={styles.actions}>
          {puzzle.hint && (
            <Pressable onPress={() => setHint(!hint)} hitSlop={8} style={styles.action}>
              <Icon name="bulb" size={16} color={colors.highlight} />
              <Text style={[styles.actionText, { color: colors.highlight }]}>Підказка</Text>
            </Pressable>
          )}
          {changed && (
            <Pressable onPress={circuit.reset} hitSlop={8} style={styles.action}>
              <Icon name="refresh" size={16} color={colors.muted} />
              <Text style={styles.actionText}>Почати спочатку</Text>
            </Pressable>
          )}
        </View>
      )}
      {hint && puzzle.hint && !solved && <Text style={styles.hint}>{puzzle.hint}</Text>}
      {hint && onReveal && puzzle.solution && !solved && (
        <Pressable
          onPress={() => {
            onReveal();
            circuit.reveal();
          }}
          hitSlop={8}
          style={styles.action}
        >
          <Icon name="eye" size={16} color={colors.muted} />
          <Text style={styles.actionText}>Показати розв’язок</Text>
        </Pressable>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: {
    gap: 10,
  },
  board: {
    alignSelf: 'center',
    padding: 8,
    borderRadius: 16,
    backgroundColor: colors.cardDim,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
  },
  bannerText: {
    flex: 1,
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
  },
  message: {
    color: colors.muted,
    fontSize: 14,
    textAlign: 'center',
  },
  tools: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tool: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 19,
    backgroundColor: colors.card,
  },
  eraser: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.cardActive,
  },
  eraserText: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  swatch: {
    width: 18,
    height: 5,
    borderRadius: 3,
  },
  toolText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  goals: {
    gap: 6,
  },
  goal: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  goalText: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 20,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionText: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '700',
  },
  hint: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 12,
  },
}));
