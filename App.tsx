// Strum: electricity as a game — lessons with live circuit puzzles, from the first lamp to the
// wiring of a flat. Three branches: the basics, electronics and the electrician's work.

import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { LessonScreen } from './src/screens/lesson-screen';
import { MapScreen } from './src/screens/map-screen';
import { ReferenceScreen } from './src/screens/reference-screen';
import { SettingsScreen } from './src/screens/settings-screen';
import { WorkshopScreen } from './src/screens/workshop-screen';
import { useHasHydrated } from './src/store';
import { makeStyles, useColors } from './src/theme';
import type { Screen } from './src/types';

export default function App() {
  const hydrated = useHasHydrated();
  const styles = useStyles();
  const colors = useColors();
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root}>
        {/* Full screen: both system bars hidden, a swipe from the edge brings them back. */}
        <StatusBar style={colors.statusBar} hidden />
        <NavigationBar hidden />
        {hydrated && <Screens />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Screens() {
  const [screen, setScreen] = useState<Screen>({ name: 'map' });
  const [round, setRound] = useState(0);
  const map = () => setScreen({ name: 'map' });
  const go = (next: Screen) => {
    if (next.name === 'lesson' || next.name === 'review') setRound((r) => r + 1);
    setScreen(next);
  };

  // Android's back button: from any screen back to the map (lessons ask first, on their own).
  useEffect(() => {
    if (screen.name === 'map' || screen.name === 'lesson' || screen.name === 'review') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      map();
      return true;
    });
    return () => subscription.remove();
  }, [screen.name]);

  switch (screen.name) {
    case 'map':
      return <MapScreen go={go} />;
    case 'lesson':
      return <LessonScreen key={round} lessonId={screen.lessonId} onExit={map} />;
    case 'review':
      return <LessonScreen key={round} lessonId={null} onExit={map} />;
    case 'workshop':
      return <WorkshopScreen onBack={map} />;
    case 'reference':
      return <ReferenceScreen onBack={map} />;
    case 'settings':
      return <SettingsScreen onBack={map} />;
  }
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
}));
