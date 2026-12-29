import { Pressable, StyleSheet } from 'react-native';
import { readableOn, useColors } from '../theme';
import { Icon, type IconName } from './Icon';

interface Props {
  icon: IconName;
  onPress: () => void;
  /** Read out by screen readers, since there is no text. */
  label: string;
  /** Background; the card colour of the theme if not given. */
  color?: string;
}

/** A round button with just an icon: back, close. */
export function IconButton({ icon, onPress, label, color }: Props) {
  const colors = useColors();
  const background = color ?? colors.card;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, opacity: pressed ? 0.75 : 1 },
        pressed && { transform: [{ scale: 0.92 }] },
      ]}
    >
      <Icon name={icon} size={22} color={readableOn(background)} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
