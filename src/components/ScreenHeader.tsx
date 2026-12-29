import { Text, View } from 'react-native';
import { makeStyles } from '../theme';
import { IconButton } from './IconButton';

interface Props {
  title: string;
  onBack: () => void;
}

/** Back button with a big title under it, for screens below the main menu. */
export function ScreenHeader({ title, onBack }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.header}>
      <IconButton icon="chevron-back" label="Назад" onPress={onBack} />
      <Text style={styles.title} numberOfLines={2} adjustsFontSizeToFit>
        {title}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  header: {
    gap: 14,
    alignItems: 'flex-start',
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
  },
}));
