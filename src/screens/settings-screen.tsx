// Settings: theme, sound, vibration, and starting the progress over.

import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { ScreenHeader } from '../components/ScreenHeader';
import { SwitchRow } from '../components/SwitchRow';
import { confirmAction } from '../format';
import { useAppStore } from '../store';
import { makeStyles, readableOn, THEME_CHOICES, useColors, type ThemeChoice } from '../theme';

const THEME_NAMES: Record<ThemeChoice, string> = { system: 'Як у телефоні', light: 'Світла', dark: 'Темна' };

export function SettingsScreen({ onBack }: { onBack: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { theme, setTheme, soundOn, setSoundOn, vibrationOn, setVibrationOn, resetProgress } = useAppStore();

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <ScreenHeader title="Налаштування" onBack={onBack} />
      <Text style={styles.section}>Тема</Text>
      <View style={styles.segments}>
        {THEME_CHOICES.map((choice) => (
          <Pressable
            key={choice}
            onPress={() => setTheme(choice)}
            accessibilityRole="radio"
            accessibilityState={{ checked: theme === choice }}
            style={[styles.segment, theme === choice && { backgroundColor: colors.accent }]}
          >
            <Text style={[styles.segmentText, theme === choice && { color: readableOn(colors.accent) }]}>{THEME_NAMES[choice]}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.card}>
        <SwitchRow title="Звуки" description="Після правильної й неправильної відповіді" icon="volume-high" value={soundOn} onChange={setSoundOn} />
        <SwitchRow title="Вібрація" icon="phone-portrait" value={vibrationOn} onChange={setVibrationOn} />
      </View>
      <Button
        label="Почати прогрес заново"
        icon="trash"
        color={colors.card}
        onPress={() =>
          confirmAction('Скинути прогрес?', 'Пройдені уроки, зірки, досвід і серію днів буде видалено.', 'Скинути', resetProgress)
        }
      />
      <Text style={styles.about}>
        Strum — навчальна гра. Вона дає основи, але не замінює навчання за фахом, перевірки знань і групи з електробезпеки.
        Не працюй під напругою.
      </Text>
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: {
    padding: 20,
    gap: 14,
  },
  section: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '800',
  },
  segments: {
    flexDirection: 'row',
    gap: 8,
  },
  segment: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  segmentText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
  },
  about: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
  },
}));
