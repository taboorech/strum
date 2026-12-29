import { Pressable, Switch, Text, View } from 'react-native';
import { makeStyles, useColors } from '../theme';
import { Icon, type IconName } from './Icon';

interface Props {
  title: string;
  description?: string;
  icon?: IconName;
  value: boolean;
  onChange: (value: boolean) => void;
}

/** A row with a title and an on/off switch; the whole row can be tapped. */
export function SwitchRow({ title, description, icon, value, onChange }: Props) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={styles.row}
    >
      {icon && <Icon name={icon} size={22} color={value ? colors.accent : colors.muted} />}
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {description && <Text style={styles.description}>{description}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.cardActive, true: colors.accent }}
        thumbColor="#ffffff"
      />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  description: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '500',
  },
}));
