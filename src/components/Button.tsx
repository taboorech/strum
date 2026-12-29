import { Pressable, Text, type StyleProp, type ViewStyle } from 'react-native';
import { makeStyles, readableOn } from '../theme';
import { Icon, type IconName } from './Icon';

interface Props {
  label: string;
  color: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  /** Smaller variant for the top bar and the language switcher. */
  small?: boolean;
  disabled?: boolean;
  /** Shown before the label. */
  icon?: IconName;
}

export function Button({ label, color, onPress, style, small, disabled, icon }: Props) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        small && styles.small,
        { backgroundColor: color, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        // Sinks a little under the finger.
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      {icon && <Icon name={icon} size={small ? 18 : 22} color={readableOn(color)} />}
      {/* Long names (e.g. "Andorra la Vella") shrink instead of wrapping. */}
      <Text
        style={[styles.label, small && styles.smallLabel, { color: readableOn(color) }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  pressed: {
    transform: [{ scale: 0.97 }],
  },
  button: {
    height: 60,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  small: {
    height: 40,
    borderRadius: 12,
    gap: 6,
  },
  label: {
    flexShrink: 1,
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  smallLabel: {
    fontSize: 15,
  },
}));
