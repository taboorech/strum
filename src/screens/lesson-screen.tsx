// A lesson, or a review round: one step at a time. A wrong answer shows why and comes back at the
// end of the lesson, until it is answered right. At the end: stars, experience, the streak.

import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import type { Puzzle } from '../circuit/types';
import { AnswerOption } from '../components/AnswerOption';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { ProgressBar } from '../components/ProgressBar';
import { PuzzleView } from '../components/PuzzleView';
import { QuickSettings } from '../components/QuickSettings';
import { RichText } from '../components/RichText';
import { lessonById, LESSONS } from '../course';
import type { Step } from '../course/types';
import { useAnswerFeedback } from '../feedback';
import { confirmAction } from '../format';
import { useAppStore, type LessonOutcome } from '../store';
import { makeStyles, useColors } from '../theme';
import type { OptionState } from '../types';

/** A step as played: where it is from (for review), and its options already shuffled. */
interface Play {
  step: Step;
  /** "lessonId#index": to remember it for review. Info and circuits have none. */
  key: string | null;
  /** Choice: the options in the shown order, and where the right one went. Order: shuffled items. */
  shown?: string[];
  answer?: number;
}

export function shuffle<T>(list: T[], random = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function prepare(step: Step, key: string | null): Play {
  if (step.type === 'choice') {
    const order = shuffle(step.options.map((_, i) => i));
    return { step, key, shown: order.map((i) => step.options[i]), answer: order.indexOf(0) };
  }
  if (step.type === 'order') {
    let shown = shuffle(step.items);
    // Never already in order.
    while (shown.every((item, i) => item === step.items[i])) shown = shuffle(step.items);
    return { step, key, shown };
  }
  return { step, key };
}

/** Questions for review: those answered wrong first, then others from finished lessons; 10 in all. */
export function reviewSteps(done: (id: string) => boolean, wrong: Record<string, true>, size = 10): Play[] {
  const all = LESSONS.filter((r) => done(r.lesson.id)).flatMap((r) =>
    r.lesson.steps.map((step, i) => ({ step, key: `${r.lesson.id}#${i}` })).filter(({ step }) => step.type === 'choice' || step.type === 'number'),
  );
  const missed = shuffle(all.filter((q) => wrong[q.key]));
  const rest = shuffle(all.filter((q) => !wrong[q.key]));
  return [...missed, ...rest].slice(0, size).map(({ step, key }) => prepare(step, key));
}

interface Props {
  /** A lesson's id, or null for a review round. */
  lessonId: string | null;
  onExit: () => void;
}

export function LessonScreen({ lessonId, onExit }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const feedback = useAnswerFeedback();
  const { finishLesson, finishReview, markQuestion } = useAppStore.getState();
  const ref = lessonId ? lessonById(lessonId) : undefined;
  const [queue, setQueue] = useState<Play[]>(() => {
    if (ref) return ref.lesson.steps.map((step, i) => prepare(step, step.type === 'info' || step.type === 'circuit' ? null : `${ref.lesson.id}#${i}`));
    const { stars, wrong } = useAppStore.getState();
    return reviewSteps((id) => stars[id] !== undefined, wrong);
  });
  const [position, setPosition] = useState(0);
  /** null: not answered yet; true / false: answered right or wrong. */
  const [verdict, setVerdict] = useState<boolean | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [right, setRight] = useState(0);
  const [outcome, setOutcome] = useState<LessonOutcome | { review: true; xp: number; streak: number; right: number; total: number } | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const play = queue[position];
  const isReview = lessonId === null;
  const reviewSize = useRef(queue.length).current;

  const leave = useCallback(() => {
    if (outcome || position === 0) return onExit();
    confirmAction(isReview ? 'Завершити повторення?' : 'Вийти з уроку?', 'Прогрес цього уроку не збережеться.', 'Вийти', onExit);
  }, [outcome, position, isReview, onExit]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      leave();
      return true;
    });
    return () => subscription.remove();
  }, [leave]);

  /** An answer to a question: right or wrong, said aloud, remembered, and a wrong one comes back. */
  const answer = (ok: boolean) => {
    setVerdict(ok);
    feedback(ok);
    if (play.key) markQuestion(play.key, ok);
    if (ok) setRight((n) => n + 1);
    else {
      setMistakes((n) => n + 1);
      if (!isReview) setQueue((q) => [...q, prepare(play.step, play.key)]);
    }
    // The explanation shows under the answer: bring it into view.
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 80);
  };

  const next = () => {
    if (position + 1 < queue.length) {
      setPosition(position + 1);
      setVerdict(null);
      scroll.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    if (ref) setOutcome(finishLesson(ref.lesson.id, mistakes));
    else setOutcome({ review: true, ...finishReview(right), right, total: reviewSize });
  };

  if (queue.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.doneTitle}>Ще нічого повторювати</Text>
        <Text style={styles.doneText}>Пройди хоча б один урок — і його питання з’являться тут.</Text>
        <Button label="На карту" icon="map" color={colors.accent} onPress={onExit} style={styles.wide} />
      </View>
    );
  }

  if (outcome) return <Outcome outcome={outcome} mistakes={mistakes} title={ref?.lesson.title ?? 'Повторення'} onExit={onExit} />;

  const needsAnswer = play.step.type !== 'info' && verdict === null;
  const progress = (position + (verdict !== null || play.step.type === 'info' ? 1 : 0)) / queue.length;

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <IconButton icon="close" label="Вийти" onPress={leave} />
        <View style={styles.middle}>
          <ProgressBar value={progress} color={colors.good} />
        </View>
        <QuickSettings />
      </View>

      <ScrollView ref={scroll} style={styles.fill} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {position >= (ref?.lesson.steps.length ?? Infinity) && (
          <View style={styles.again}>
            <Icon name="refresh" size={14} color={colors.orange} />
            <Text style={styles.againText}>Ще раз — тут була помилка</Text>
          </View>
        )}
        <StepView key={position} play={play} verdict={verdict} onAnswer={answer} />
      </ScrollView>

      {(play.step.type !== 'number' && play.step.type !== 'order') || verdict !== null ? (
        <View style={styles.footer}>
          <Button
            label={position + 1 < queue.length ? 'Далі' : 'Завершити'}
            icon={position + 1 < queue.length ? 'arrow-forward' : 'flag'}
            color={verdict === false ? colors.bad : colors.accent}
            disabled={needsAnswer}
            onPress={next}
          />
        </View>
      ) : null}
    </View>
  );
}

interface StepProps {
  play: Play;
  verdict: boolean | null;
  onAnswer: (right: boolean) => void;
}

function StepView({ play, verdict, onAnswer }: StepProps) {
  const { step } = play;
  switch (step.type) {
    case 'info':
      return <InfoStep title={step.title} text={step.text} circuit={step.circuit} />;
    case 'choice':
      return <ChoiceStep play={play} verdict={verdict} onAnswer={onAnswer} />;
    case 'number':
      return <NumberStep play={play} verdict={verdict} onAnswer={onAnswer} />;
    case 'order':
      return <OrderStep play={play} verdict={verdict} onAnswer={onAnswer} />;
    case 'circuit':
      return <CircuitStep play={play} verdict={verdict} onAnswer={onAnswer} />;
  }
}

function InfoStep({ title, text, circuit }: { title: string; text: string; circuit?: Puzzle }) {
  const styles = useStyles();
  return (
    <>
      <Text style={styles.kicker}>Теорія</Text>
      <Text style={styles.title}>{title}</Text>
      <RichText text={text} />
      {circuit && <PuzzleView puzzle={circuit} />}
    </>
  );
}

/** Right or wrong, and why. */
function Verdict({ ok, explain, answer }: { ok: boolean; explain?: string; answer?: string }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={[styles.verdict, { borderColor: ok ? colors.good : colors.bad }]}>
      <View style={styles.verdictHead}>
        <Icon name={ok ? 'checkmark-circle' : 'close-circle'} size={24} color={ok ? colors.good : colors.bad} />
        <Text style={[styles.verdictTitle, { color: ok ? colors.good : colors.bad }]}>{ok ? 'Правильно!' : answer ? `Правильно: ${answer}` : 'Не зовсім'}</Text>
      </View>
      {explain ? <Text style={styles.explain}>{explain}</Text> : null}
    </View>
  );
}

function ChoiceStep({ play, verdict, onAnswer }: StepProps) {
  const styles = useStyles();
  const step = play.step as Extract<Step, { type: 'choice' }>;
  const [picked, setPicked] = useState<number | null>(null);
  const stateOf = (i: number): OptionState => {
    if (picked === null) return 'waiting';
    if (i === play.answer) return 'correct';
    if (i === picked) return 'wrong';
    return 'dimmed';
  };
  return (
    <>
      <Text style={styles.question}>{step.q}</Text>
      {step.circuit && <PuzzleView puzzle={step.circuit} />}
      <View style={styles.options}>
        {play.shown!.map((text, i) => (
          <AnswerOption
            key={i}
            index={i}
            text={text}
            state={stateOf(i)}
            disabled={picked !== null}
            onPress={() => {
              setPicked(i);
              onAnswer(i === play.answer);
            }}
          />
        ))}
      </View>
      {verdict !== null && <Verdict ok={verdict} explain={step.explain} />}
    </>
  );
}

/** "2,5" or "2.5" → 2.5; anything else → NaN. */
export function parseNumber(text: string): number {
  const clean = text.replace(/\s/g, '').replace(',', '.');
  return /^-?\d*\.?\d+$/.test(clean) ? Number(clean) : NaN;
}

export function isClose(value: number, answer: number, tolerance = 0.01): boolean {
  return Math.abs(value - answer) <= Math.max(Math.abs(answer) * tolerance, 1e-9);
}

function NumberStep({ play, verdict, onAnswer }: StepProps) {
  const styles = useStyles();
  const colors = useColors();
  const step = play.step as Extract<Step, { type: 'number' }>;
  const [text, setText] = useState('');
  const value = parseNumber(text);
  const check = () => onAnswer(isClose(value, step.answer, step.tolerance));
  const shown = `${String(step.answer).replace('.', ',')} ${step.unit}`;
  return (
    <>
      <View style={styles.kickerRow}>
        <Icon name="calculator" size={16} color={colors.accent} />
        <Text style={styles.kicker}>Розрахунок</Text>
      </View>
      <Text style={styles.question}>{step.q}</Text>
      <View style={styles.inputRow}>
        <TextInput
          value={text}
          onChangeText={setText}
          editable={verdict === null}
          keyboardType="decimal-pad"
          placeholder="Відповідь"
          placeholderTextColor={colors.muted}
          onSubmitEditing={() => Number.isFinite(value) && check()}
          style={[styles.input, verdict !== null && { borderColor: verdict ? colors.good : colors.bad }]}
          accessibilityLabel="Відповідь"
        />
        <Text style={styles.unit}>{step.unit}</Text>
      </View>
      {verdict === null ? (
        <Button label="Перевірити" icon="checkmark" color={colors.accent} disabled={!Number.isFinite(value)} onPress={check} />
      ) : (
        <Verdict ok={verdict} explain={step.explain} answer={verdict ? undefined : shown} />
      )}
    </>
  );
}

function OrderStep({ play, verdict, onAnswer }: StepProps) {
  const styles = useStyles();
  const colors = useColors();
  const step = play.step as Extract<Step, { type: 'order' }>;
  const items = play.shown!;
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (item: string) => {
    if (verdict !== null) return;
    setPicked(picked.includes(item) ? picked.slice(0, picked.indexOf(item)) : [...picked, item]);
  };
  return (
    <>
      <View style={styles.kickerRow}>
        <Icon name="list" size={16} color={colors.accent} />
        <Text style={styles.kicker}>По порядку</Text>
      </View>
      <Text style={styles.question}>{step.q}</Text>
      <Text style={styles.hintText}>Торкайся пунктів у правильному порядку. Торкнись обраного, щоб скасувати.</Text>
      <View style={styles.options}>
        {items.map((item) => {
          const n = picked.indexOf(item);
          const placedRight = verdict !== null && step.items[n] === item;
          return (
            <Pressable
              key={item}
              onPress={() => toggle(item)}
              style={[styles.orderItem, n >= 0 && { borderColor: verdict === null ? colors.accent : placedRight ? colors.good : colors.bad }]}
            >
              <View style={[styles.orderNumber, n >= 0 && { backgroundColor: verdict === null ? colors.accent : placedRight ? colors.good : colors.bad }]}>
                <Text style={styles.orderNumberText}>{n >= 0 ? n + 1 : ''}</Text>
              </View>
              <Text style={styles.orderText}>{item}</Text>
            </Pressable>
          );
        })}
      </View>
      {verdict === null ? (
        <Button
          label="Перевірити"
          icon="checkmark"
          color={colors.accent}
          disabled={picked.length !== items.length}
          onPress={() => onAnswer(picked.every((item, i) => item === step.items[i]))}
        />
      ) : (
        <Verdict ok={verdict} explain={verdict ? step.explain : `Правильний порядок:\n${step.items.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n${step.explain}`} />
      )}
    </>
  );
}

function CircuitStep({ play, verdict, onAnswer }: StepProps) {
  const styles = useStyles();
  const colors = useColors();
  const step = play.step as Extract<Step, { type: 'circuit' }>;
  const revealed = useRef(false);
  const solved = useCallback(() => onAnswer(!revealed.current), [onAnswer]);
  return (
    <>
      <View style={styles.kickerRow}>
        <Icon name="flash" size={16} color={colors.highlight} />
        <Text style={[styles.kicker, { color: colors.highlight }]}>Схема</Text>
      </View>
      <Text style={styles.question}>{step.task}</Text>
      <PuzzleView puzzle={step.puzzle} onSolved={solved} onReveal={() => (revealed.current = true)} />
      {verdict !== null && <Verdict ok explain={step.explain ?? 'Схема працює!'} />}
    </>
  );
}

function Outcome({
  outcome,
  mistakes,
  title,
  onExit,
}: {
  outcome: LessonOutcome | { review: true; xp: number; streak: number; right: number; total: number };
  mistakes: number;
  title: string;
  onExit: () => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const review = 'review' in outcome;
  const stars = review ? 0 : outcome.stars;
  const headline = review ? 'Повторення завершено' : stars === 3 ? 'Бездоганно!' : stars === 2 ? 'Чудова робота!' : 'Урок пройдено!';
  return (
    <ScrollView contentContainerStyle={styles.center}>
      {!review && (
        <View style={styles.stars}>
          {[1, 2, 3].map((n) => (
            <Icon key={n} name={n <= stars ? 'star' : 'star-outline'} size={n === 2 ? 64 : 52} color={n <= stars ? colors.highlight : colors.muted} />
          ))}
        </View>
      )}
      {review && <Icon name="refresh-circle" size={72} color={colors.accent} />}
      <Text style={styles.doneTitle}>{headline}</Text>
      <Text style={styles.doneText}>{title}</Text>
      <View style={styles.tiles}>
        <Tile icon="flash" color={colors.highlight} value={`+${outcome.xp}`} label="досвіду" />
        <Tile icon="flame" color={colors.orange} value={String(outcome.streak)} label={dayWord(outcome.streak)} />
        {review ? (
          <Tile icon="checkmark-circle" color={colors.good} value={`${outcome.right}/${outcome.total}`} label="правильно" />
        ) : (
          <Tile icon="close-circle" color={mistakes ? colors.bad : colors.good} value={String(mistakes)} label={mistakes === 1 ? 'помилка' : 'помилок'} />
        )}
      </View>
      {!review && outcome.better && <Text style={styles.doneText}>Новий рекорд зірок для цього уроку!</Text>}
      <Button label="На карту" icon="map" color={colors.accent} onPress={onExit} style={styles.wide} />
    </ScrollView>
  );
}

/** "1 день", "3 дні", "5 днів" — of the streak. */
export function dayWord(n: number): string {
  const ten = n % 10;
  const hundred = n % 100;
  if (ten === 1 && hundred !== 11) return 'день поспіль';
  if (ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14)) return 'дні поспіль';
  return 'днів поспіль';
}

function Tile({ icon, color, value, label }: { icon: 'flash' | 'flame' | 'checkmark-circle' | 'close-circle'; color: string; value: string; label: string }) {
  const styles = useStyles();
  return (
    <View style={styles.tile}>
      <Icon name={icon} size={24} color={color} />
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: {
    flex: 1,
  },
  fill: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
  },
  middle: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 16,
  },
  again: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  againText: {
    color: colors.orange,
    fontSize: 13,
    fontWeight: '800',
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  kicker: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '800',
    marginTop: -8,
  },
  question: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 27,
  },
  hintText: {
    color: colors.muted,
    fontSize: 14,
    marginTop: -8,
  },
  options: {
    gap: 10,
  },
  verdict: {
    gap: 8,
    padding: 14,
    borderRadius: 16,
    borderWidth: 2,
    backgroundColor: colors.card,
  },
  verdictHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  verdictTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
  },
  explain: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  input: {
    flex: 1,
    height: 56,
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.cardActive,
  },
  unit: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    minWidth: 40,
  },
  orderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  orderNumber: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardDim,
  },
  orderNumberText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
  },
  orderText: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 14,
  },
  stars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  doneTitle: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '800',
    textAlign: 'center',
  },
  doneText: {
    color: colors.muted,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  tiles: {
    flexDirection: 'row',
    gap: 10,
    marginVertical: 8,
  },
  tile: {
    width: 100,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: colors.card,
  },
  tileValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
  },
  tileLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  wide: {
    alignSelf: 'stretch',
  },
}));
