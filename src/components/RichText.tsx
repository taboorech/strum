// Lesson text with a little markup: paragraphs split by a blank line, **bold**, lines starting
// with "• " as a list, and lines starting with "= " as formulas in a box.

import { Text, View } from 'react-native';
import { makeStyles } from '../theme';

/** "Опір — **в омах**" → plain and bold pieces. */
function Inline({ text, style }: { text: string; style: object }) {
  const styles = useStyles();
  const pieces = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <Text style={style}>
      {pieces.map((piece, i) =>
        piece.startsWith('**') ? (
          <Text key={i} style={styles.bold}>
            {piece.slice(2, -2)}
          </Text>
        ) : (
          piece
        ),
      )}
    </Text>
  );
}

export function RichText({ text }: { text: string }) {
  const styles = useStyles();
  return (
    <View style={styles.wrap}>
      {text.split('\n\n').map((para, i) => {
        const lines = para.split('\n');
        if (lines.every((l) => l.startsWith('= '))) {
          return (
            <View key={i} style={styles.formulas}>
              {lines.map((l, j) => (
                <Text key={j} style={styles.formula}>
                  {l.slice(2)}
                </Text>
              ))}
            </View>
          );
        }
        return (
          <View key={i} style={styles.para}>
            {lines.map((l, j) =>
              l.startsWith('• ') ? (
                <View key={j} style={styles.bulletRow}>
                  <Text style={styles.bullet}>•</Text>
                  <Inline text={l.slice(2)} style={styles.bulletText} />
                </View>
              ) : (
                <Inline key={j} text={l} style={styles.text} />
              ),
            )}
          </View>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: {
    gap: 12,
  },
  para: {
    gap: 6,
  },
  text: {
    color: colors.text,
    fontSize: 17,
    lineHeight: 25,
  },
  bold: {
    fontWeight: '800',
  },
  bulletRow: {
    flexDirection: 'row',
    gap: 8,
  },
  bullet: {
    color: colors.accent,
    fontSize: 17,
    lineHeight: 25,
    fontWeight: '800',
  },
  bulletText: {
    flex: 1,
    color: colors.text,
    fontSize: 17,
    lineHeight: 25,
  },
  formulas: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderLeftWidth: 4,
    borderLeftColor: colors.highlight,
  },
  formula: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
}));
