// The workshop: an empty board and every part, to build anything and see what happens.

import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { PuzzleView } from '../components/PuzzleView';
import { ScreenHeader } from '../components/ScreenHeader';
import type { Puzzle } from '../circuit/types';
import { makeStyles, useColors } from '../theme';

const SANDBOX: Puzzle = {
  w: 6,
  h: 6,
  parts: [],
  tools: [
    { kind: 'wire' },
    { kind: 'battery', value: 6 },
    { kind: 'battery', value: 9 },
    { kind: 'lamp' },
    { kind: 'resistor', value: 100 },
    { kind: 'resistor', value: 470 },
    { kind: 'resistor', value: 1000 },
    { kind: 'led', ledColor: 'red' },
    { kind: 'led', ledColor: 'green' },
    { kind: 'led', ledColor: 'blue' },
    { kind: 'switch' },
    { kind: 'fuse', value: 1 },
    { kind: 'voltmeter' },
    { kind: 'ammeter' },
  ],
};

export function WorkshopScreen({ onBack }: { onBack: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const [round, setRound] = useState(0);
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <ScreenHeader title="Майстерня" onBack={onBack} />
      <Text style={styles.hint}>
        Обери деталь унизу й торкнись між двома точками. Щоб прибрати будь-яку деталь, увімкни гумку й торкнись деталі. Батарейку й світлодіод можна розвернути: торкнись їх, коли обрана така сама деталь.
      </Text>
      <PuzzleView key={round} puzzle={SANDBOX} />
      <View style={styles.row}>
        <Button small label="Очистити" icon="trash" color={colors.card} onPress={() => setRound(round + 1)} />
      </View>
      <Text style={styles.note}>Лампа розрахована на 6 В і 3 Вт. Світлодіоду треба 5–20 мА: без резистора він згорить.</Text>
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: {
    padding: 20,
    gap: 14,
  },
  hint: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  row: {
    flexDirection: 'row',
  },
  note: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
  },
}));
