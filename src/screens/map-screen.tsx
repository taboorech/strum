// The home screen: the rank and the streak, a button to go on, and the map of lessons — three
// branches, each a winding path of lessons that open one after another.

import { Pressable, ScrollView, Text, View } from 'react-native';
import { Icon, type IconName } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { ProgressBar } from '../components/ProgressBar';
import { BRANCHES, isOpen, LESSONS, rankOf, type LessonRef } from '../course';
import type { Branch } from '../course/types';
import { currentStreak, useAppStore } from '../store';
import { makeStyles, readableOn, useColors, type Palette } from '../theme';
import type { Screen } from '../types';

export const branchColor = (branch: Branch, colors: Palette) =>
  ({ basics: colors.accent, electronics: colors.accentAlt, electrician: colors.orange })[branch];
const BRANCH_ICONS: Record<Branch, IconName> = { basics: 'flash', electronics: 'hardware-chip', electrician: 'construct' };
/** Sideways shift of the lessons along the path, in pixels. */
const WAVE = [0, 56, 84, 56, 0, -56, -84, -56];

export function MapScreen({ go }: { go: (screen: Screen) => void }) {
  const styles = useStyles();
  const colors = useColors();
  const stars = useAppStore((s) => s.stars);
  const xp = useAppStore((s) => s.xp);
  const streak = currentStreak(useAppStore((s) => s.streak));
  const done = (id: string) => stars[id] !== undefined;
  const rank = rankOf(xp);
  const nextLesson = LESSONS.find((r) => !done(r.lesson.id) && isOpen(r, done));
  const anyDone = LESSONS.some((r) => done(r.lesson.id));
  const totalStars = Object.values(stars).reduce((a, b) => a + b, 0);

  return (
    <ScrollView contentContainerStyle={styles.screen} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={styles.rank}>
          <Text style={styles.rankTitle}>{rank.title}</Text>
          <ProgressBar value={rank.progress} color={colors.highlight} />
          <Text style={styles.rankNext}>{rank.next ? `${xp} досвіду · до «${rank.next}» ще ${rank.toNext}` : `${xp} досвіду · найвищий розряд`}</Text>
        </View>
        <View style={styles.chip}>
          <Icon name="flame" size={18} color={streak > 0 ? colors.orange : colors.muted} />
          <Text style={styles.chipText}>{streak}</Text>
        </View>
        <IconButton icon="settings-sharp" label="Налаштування" onPress={() => go({ name: 'settings' })} />
      </View>

      {nextLesson && (
        <Pressable
          onPress={() => go({ name: 'lesson', lessonId: nextLesson.lesson.id })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.continue, { backgroundColor: branchColor(nextLesson.unit.branch, colors) }, pressed && styles.pressed]}
        >
          <View style={styles.fill}>
            <Text style={styles.continueKicker}>{anyDone ? 'Продовжити' : 'Почати навчання'}</Text>
            <Text style={styles.continueTitle}>{nextLesson.lesson.title}</Text>
            <Text style={styles.continueSub}>{nextLesson.unit.title}</Text>
          </View>
          <Icon name="play-circle" size={48} color="#fff" />
        </Pressable>
      )}

      <View style={styles.tiles}>
        <Tile icon="refresh-circle" title="Повторення" color={colors.teal} disabled={!anyDone} onPress={() => go({ name: 'review' })} />
        <Tile icon="build" title="Майстерня" color={colors.pink} onPress={() => go({ name: 'workshop' })} />
        <Tile icon="book" title="Довідник" color={colors.lime} onPress={() => go({ name: 'reference' })} />
      </View>

      {BRANCHES.map((branch) => {
        const refs = LESSONS.filter((r) => r.unit.branch === branch.id);
        const color = branchColor(branch.id, colors);
        const locked = !isOpen(refs[0], done);
        const branchStars = refs.reduce((n, r) => n + (stars[r.lesson.id] ?? 0), 0);
        return (
          <View key={branch.id} style={styles.branch}>
            <View style={styles.branchHead}>
              <View style={[styles.branchIcon, { backgroundColor: locked ? colors.cardDim : color }]}>
                <Icon name={BRANCH_ICONS[branch.id]} size={22} color={locked ? colors.muted : readableOn(color)} />
              </View>
              <View style={styles.fill}>
                <Text style={styles.branchTitle}>{branch.title}</Text>
                <Text style={styles.branchSub}>{locked ? 'Відкриється, коли пройдеш «Основи»' : branch.subtitle}</Text>
              </View>
              <View style={styles.branchStars}>
                <Icon name="star" size={14} color={colors.highlight} />
                <Text style={styles.branchStarsText}>
                  {branchStars}/{refs.length * 3}
                </Text>
              </View>
            </View>
            {refs.map((ref, i) => (
              <View key={ref.lesson.id}>
                {(i === 0 || refs[i - 1].unit !== ref.unit) && <Text style={[styles.unit, { color: locked ? colors.muted : color }]}>{ref.unit.title}</Text>}
                <LessonNode refItem={ref} shift={WAVE[i % WAVE.length]} color={color} stars={stars[ref.lesson.id]} open={isOpen(ref, done)} current={ref === nextLesson} onPress={() => go({ name: 'lesson', lessonId: ref.lesson.id })} />
              </View>
            ))}
          </View>
        );
      })}
      <Text style={styles.footer}>
        Зірок зібрано: {totalStars} з {LESSONS.length * 3}
      </Text>
    </ScrollView>
  );
}

function LessonNode({
  refItem,
  shift,
  color,
  stars,
  open,
  current,
  onPress,
}: {
  refItem: LessonRef;
  shift: number;
  color: string;
  stars: number | undefined;
  open: boolean;
  current: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const done = stars !== undefined;
  return (
    <View style={[styles.nodeWrap, { transform: [{ translateX: shift }] }]}>
      <Pressable
        onPress={onPress}
        disabled={!open}
        accessibilityRole="button"
        accessibilityLabel={`${refItem.lesson.title}${open ? '' : ', закрито'}`}
        style={({ pressed }) => [
          styles.node,
          { backgroundColor: open ? color : colors.cardDim, borderColor: current ? colors.highlight : 'transparent' },
          pressed && styles.pressed,
        ]}
      >
        <Icon name={!open ? 'lock-closed' : done ? 'checkmark' : current ? 'play' : 'flash'} size={30} color={open ? readableOn(color) : colors.muted} />
      </Pressable>
      {done && (
        <View style={styles.nodeStars}>
          {[1, 2, 3].map((n) => (
            <Icon key={n} name="star" size={14} color={n <= stars ? colors.highlight : colors.cardActive} />
          ))}
        </View>
      )}
      <Text style={[styles.nodeTitle, !open && { color: colors.muted }]} numberOfLines={2}>
        {refItem.lesson.title}
      </Text>
    </View>
  );
}

function Tile({ icon, title, color, onPress, disabled }: { icon: IconName; title: string; color: string; onPress: () => void; disabled?: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.tile, pressed && { backgroundColor: colors.cardActive }, disabled && { opacity: 0.45 }]}
    >
      <View style={[styles.tileIcon, { backgroundColor: color }]}>
        <Icon name={icon} size={22} color={readableOn(color)} />
      </View>
      <Text style={styles.tileTitle} numberOfLines={1} adjustsFontSizeToFit>
        {title}
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  fill: {
    flex: 1,
  },
  screen: {
    padding: 20,
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rank: {
    flex: 1,
    gap: 6,
  },
  rankTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  rankNext: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: colors.card,
  },
  chipText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  continue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 18,
    borderRadius: 20,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  continueKicker: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  continueTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '800',
  },
  continueSub: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 14,
    fontWeight: '600',
  },
  tiles: {
    flexDirection: 'row',
    gap: 10,
  },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 6,
    borderRadius: 16,
    backgroundColor: colors.card,
  },
  tileIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  branch: {
    gap: 4,
    marginTop: 8,
  },
  branchHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  branchIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  branchTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
  },
  branchSub: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  branchStars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  branchStarsText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '800',
  },
  unit: {
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 4,
  },
  nodeWrap: {
    alignItems: 'center',
    alignSelf: 'center',
    width: 140,
    paddingVertical: 6,
    gap: 4,
  },
  node: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    // A little lifted from the page.
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  nodeStars: {
    flexDirection: 'row',
    gap: 2,
  },
  nodeTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  footer: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 8,
  },
}));
