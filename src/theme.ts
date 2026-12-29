// Colours of the app in a dark and a light theme, and the hooks that pick the current one.
// In a component:  const colors = useColors();   const styles = useStyles();
// where useStyles = makeStyles((colors) => ({ … })) is declared next to the component.

import { StyleSheet, useColorScheme } from 'react-native';
import { useAppStore } from './store';
import type { OptionState } from './types';

const dark = {
  bg: '#1c1f30',
  card: '#303550',
  cardDim: '#26293d',
  cardActive: '#545e8a',
  accent: '#4d8cf5',
  accentAlt: '#8c5ce6',
  orange: '#e0803a',
  pink: '#d94f8c',
  teal: '#1fae9f',
  lime: '#8cb83a',
  /** Yellow of the result message and the record. */
  highlight: '#f5b833',
  good: '#2eb86b',
  bad: '#e04d45',
  text: '#ffffff',
  muted: '#a6adc7',
  statusBar: 'light' as 'light' | 'dark',
  /** Answer buttons before and after answering. */
  option: {
    waiting: '#303550',
    correct: '#2eb86b',
    wrong: '#e04d45',
    dimmed: '#26293d',
  } satisfies Record<OptionState, string>,
};

export type Palette = typeof dark;

const light: Palette = {
  bg: '#eef1f7',
  card: '#ffffff',
  cardDim: '#e3e7f0',
  cardActive: '#c9d1e6',
  accent: '#2f6fe0',
  accentAlt: '#7a4bd6',
  orange: '#d9722a',
  pink: '#cc3f7d',
  teal: '#0f8c80',
  lime: '#5f8f1c',
  highlight: '#c98a06',
  good: '#1f9a55',
  bad: '#d43c34',
  text: '#1b1e2e',
  muted: '#5f6680',
  statusBar: 'dark',
  option: {
    waiting: '#ffffff',
    correct: '#1f9a55',
    wrong: '#d43c34',
    dimmed: '#e3e7f0',
  },
};

export const PALETTES = { dark, light };

/** What StyleSheet.create accepts. */
type Styles = Parameters<typeof StyleSheet.create>[0];
export type ThemeChoice = 'system' | 'light' | 'dark';
export const THEME_CHOICES: ThemeChoice[] = ['system', 'light', 'dark'];

/**
 * The palette for the player's choice, or for the phone's setting. Anything unexpected (a state
 * from before themes existed, kept alive by a hot reload) counts as "same as phone".
 */
export function paletteFor(choice: unknown, system: string | null | undefined): Palette {
  if (choice === 'light' || choice === 'dark') return PALETTES[choice];
  return system === 'light' ? light : dark;
}

/** The palette for the player's choice in Settings, or for the phone's setting. */
export function useColors(): Palette {
  const choice = useAppStore((s) => s.theme);
  const system = useColorScheme();
  return paletteFor(choice, system);
}

/**
 * Declares styles that depend on the theme. Each palette's styles are created once and reused.
 *   const useStyles = makeStyles((colors) => ({ title: { color: colors.text } }));
 */
export function makeStyles<T extends Styles>(factory: (colors: Palette) => T & Styles): () => Readonly<T> {
  const cache = new Map<Palette, Readonly<T>>();
  return function useStyles() {
    const colors = useColors();
    let styles = cache.get(colors);
    if (!styles) {
      styles = StyleSheet.create(factory(colors));
      cache.set(colors, styles);
    }
    return styles;
  };
}

/** White or dark text, whichever reads better on the given background colour (#rrggbb). */
export function readableOn(background: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(background.slice(i, i + 2), 16) / 255);
  const linear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  return luminance > 0.4 ? dark.bg : '#ffffff';
}
