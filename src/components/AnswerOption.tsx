import { Platform, Pressable, Text } from 'react-native';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';
import { makeStyles, readableOn, useColors } from '../theme';
import type { OptionState } from '../types';

const LETTERS = ['А', 'Б', 'В', 'Г'];
/** Size of the circle and of its letter. */
const SIZE = 30;
const FONT_SIZE = 14;
/**
 * The letter is drawn, not laid out as text: a text box is centred by the font's line, which on
 * Android includes room above and below the letters and differs from font to font, so the
 * letter drifts. Drawn, it stands on a baseline: half the height of a capital (about 0.7 of the
 * font size) below the centre puts the capital exactly in the middle.
 */
const BASELINE = SIZE / 2 + FONT_SIZE * 0.36;
const FONT = Platform.OS === 'web' ? 'system-ui, -apple-system, sans-serif' : undefined;

interface Props {
  index: number;
  text: string;
  state: OptionState;
  /** Chosen in the exam, before anything is shown as right or wrong. */
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
}

/** One of the four answers: a letter in a circle and the text, which may take several lines. */
export function AnswerOption({ index, text, state, selected, disabled, onPress }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const background = selected && state === 'waiting' ? colors.accent : colors.option[state];
  const color = state === 'waiting' && !selected ? colors.text : readableOn(background);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.option,
        { backgroundColor: background },
        pressed && !disabled && styles.pressed,
        pressed && !disabled && state === 'waiting' && !selected && { backgroundColor: colors.cardActive },
      ]}
    >
      <Svg width={SIZE} height={SIZE} style={styles.letter}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2 - 1} stroke={color} strokeWidth={2} fill="none" />
        <SvgText x={SIZE / 2} y={BASELINE} fill={color} fontSize={FONT_SIZE} fontWeight="800" fontFamily={FONT} textAnchor="middle">
          {LETTERS[index]}
        </SvgText>
      </Svg>
      <Text style={[styles.text, { color }]}>{text}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles(() => ({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
  },
  pressed: {
    transform: [{ scale: 0.98 }],
  },
  letter: {
    flexShrink: 0,
  },
  text: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 21,
  },
}));
