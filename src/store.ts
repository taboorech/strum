// App-wide state, saved on the phone: settings, finished lessons with their stars, experience,
// the streak of days, and the questions answered wrong (for review).
// Read in a component with a selector: useAppStore((s) => s.xp).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { lessonXp, starsFor } from './course';
import type { ThemeChoice } from './theme';

/** Days in a row with at least one lesson or review. */
export interface Streak {
  count: number;
  /** Local date of the last day, "2026-12-29". */
  last: string;
}

/** What finishing a lesson brought. */
export interface LessonOutcome {
  stars: 1 | 2 | 3;
  xp: number;
  /** The lesson was done for the first time. */
  first: boolean;
  /** More stars than before. */
  better: boolean;
  streak: number;
}

export interface AppStore {
  theme: ThemeChoice;
  soundOn: boolean;
  vibrationOn: boolean;
  /** Best stars per finished lesson. */
  stars: Record<string, number>;
  xp: number;
  streak: Streak;
  /** Questions answered wrong the last time ("lessonId#step"), to come back in review. */
  wrong: Record<string, true>;
  setTheme: (theme: ThemeChoice) => void;
  setSoundOn: (on: boolean) => void;
  setVibrationOn: (on: boolean) => void;
  finishLesson: (id: string, mistakes: number) => LessonOutcome;
  /** A review round: two points per right answer. */
  finishReview: (right: number) => { xp: number; streak: number };
  markQuestion: (key: string, right: boolean) => void;
  resetProgress: () => void;
}

type Saved = Pick<AppStore, 'theme' | 'soundOn' | 'vibrationOn' | 'stars' | 'xp' | 'streak' | 'wrong'>;

/** The local date, "2026-12-29". */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function dayBefore(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return today(new Date(y, m - 1, d - 1));
}

/** The streak after some activity today. */
export function extendStreak(streak: Streak, day = today()): Streak {
  if (streak.last === day) return streak;
  return { count: streak.last === dayBefore(day) ? streak.count + 1 : 1, last: day };
}

/** The streak as it stands now: lost if neither today nor yesterday was active. */
export function currentStreak(streak: Streak, day = today()): number {
  return streak.last === day || streak.last === dayBefore(day) ? streak.count : 0;
}

const NO_STREAK: Streak = { count: 0, last: '' };

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      theme: 'system',
      soundOn: true,
      vibrationOn: true,
      stars: {},
      xp: 0,
      streak: NO_STREAK,
      wrong: {},
      setTheme: (theme) => set({ theme }),
      setSoundOn: (soundOn) => set({ soundOn }),
      setVibrationOn: (vibrationOn) => set({ vibrationOn }),
      finishLesson: (id, mistakes) => {
        const { stars, xp, streak } = get();
        const got = starsFor(mistakes);
        const before = stars[id];
        const first = before === undefined;
        const gained = lessonXp(got, first);
        const next = extendStreak(streak);
        set({ stars: { ...stars, [id]: Math.max(before ?? 0, got) }, xp: xp + gained, streak: next });
        return { stars: got, xp: gained, first, better: !first && got > before, streak: next.count };
      },
      finishReview: (right) => {
        const gained = right * 2;
        const next = right > 0 ? extendStreak(get().streak) : get().streak;
        set({ xp: get().xp + gained, streak: next });
        return { xp: gained, streak: currentStreak(next) };
      },
      markQuestion: (key, right) => {
        const wrong = { ...get().wrong };
        if (right) delete wrong[key];
        else wrong[key] = true;
        set({ wrong });
      },
      resetProgress: () => set({ stars: {}, xp: 0, streak: NO_STREAK, wrong: {} }),
    }),
    {
      name: 'strum/store',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s): Saved => ({
        theme: s.theme,
        soundOn: s.soundOn,
        vibrationOn: s.vibrationOn,
        stars: s.stars,
        xp: s.xp,
        streak: s.streak,
        wrong: s.wrong,
      }),
      // Keep only what is valid: saved data may be damaged or from another version.
      merge: (saved, current) => ({ ...current, ...restore(saved) }),
    },
  ),
);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The valid part of saved state. */
export function restore(saved: unknown): Partial<Saved> {
  if (!isRecord(saved)) return {};
  const out: Partial<Saved> = {};
  if (saved.theme === 'system' || saved.theme === 'light' || saved.theme === 'dark') out.theme = saved.theme;
  if (typeof saved.soundOn === 'boolean') out.soundOn = saved.soundOn;
  if (typeof saved.vibrationOn === 'boolean') out.vibrationOn = saved.vibrationOn;
  if (isRecord(saved.stars)) {
    out.stars = Object.fromEntries(
      Object.entries(saved.stars).filter((e): e is [string, number] => e[1] === 1 || e[1] === 2 || e[1] === 3),
    );
  }
  if (typeof saved.xp === 'number' && Number.isFinite(saved.xp) && saved.xp >= 0) out.xp = Math.floor(saved.xp);
  if (isRecord(saved.streak) && Number.isInteger(saved.streak.count) && typeof saved.streak.last === 'string') {
    out.streak = { count: saved.streak.count as number, last: saved.streak.last };
  }
  if (isRecord(saved.wrong)) out.wrong = Object.fromEntries(Object.keys(saved.wrong).map((k) => [k, true as const]));
  return out;
}

/** True once the saved state has been loaded (a few ms after launch). */
export function useHasHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useAppStore.persist.onFinishHydration(() => onChange()),
    () => useAppStore.persist.hasHydrated(),
  );
}
