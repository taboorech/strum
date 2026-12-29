// A gear button in the game's top bar: sound and vibration can be switched off without leaving
// the round. These are the same settings as on the Settings screen, so the choice is kept.

import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppStore } from '../store';
import { makeStyles } from '../theme';
import { IconButton } from './IconButton';
import { SwitchRow } from './SwitchRow';

export function QuickSettings() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const soundOn = useAppStore((s) => s.soundOn);
  const setSoundOn = useAppStore((s) => s.setSoundOn);
  const vibrationOn = useAppStore((s) => s.vibrationOn);
  const setVibrationOn = useAppStore((s) => s.setVibrationOn);

  return (
    <>
      <IconButton icon="settings-sharp" label="Налаштування" onPress={() => setOpen(true)} />
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        {/* A tap anywhere outside the card closes it. */}
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Закрити">
          <Pressable style={[styles.card, { marginTop: insets.top + 56 }]} onPress={() => {}}>
            <Text style={styles.title}>Звук</Text>
            <SwitchRow icon="volume-high" title="Звуки" value={soundOn} onChange={setSoundOn} />
            <View style={styles.divider} />
            <SwitchRow icon="phone-portrait" title="Вібрація" value={vibrationOn} onChange={setVibrationOn} />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: {
    flex: 1,
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  card: {
    width: 280,
    borderRadius: 18,
    paddingTop: 12,
    backgroundColor: colors.card,
    overflow: 'hidden',
    // Lifted above the game.
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
  },
  title: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  divider: {
    height: 1,
    backgroundColor: colors.cardActive,
    marginLeft: 50,
  },
}));
