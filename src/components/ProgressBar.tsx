import { View } from 'react-native';
import { makeStyles, useColors } from '../theme';

interface Props {
  /** 0–1. */
  value: number;
  color?: string;
  height?: number;
}

export function ProgressBar({ value, color, height = 8 }: Props) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      <View
        style={{
          width: `${Math.max(0, Math.min(1, value)) * 100}%`,
          height,
          borderRadius: height / 2,
          backgroundColor: color ?? colors.accent,
        }}
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  track: {
    backgroundColor: colors.cardDim,
    overflow: 'hidden',
  },
}));
