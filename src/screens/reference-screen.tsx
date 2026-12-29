// The cheat sheet: formulas, wire colours, cables and breakers, units, safety.

import { ScrollView, Text, View } from 'react-native';
import { RichText } from '../components/RichText';
import { ScreenHeader } from '../components/ScreenHeader';
import { makeStyles } from '../theme';

const SECTIONS: { title: string; text: string }[] = [
  { title: 'Закон Ома', text: '= I = U / R\n= U = I × R\n= R = U / I\n\nU — напруга (В), I — струм (А), R — опір (Ом).' },
  { title: 'Потужність і енергія', text: '= P = U × I\n= P = I² × R = U² / R\n= E = P × t\n\nP — у ватах (Вт), E — у кіловат-годинах (кВт·год).' },
  {
    title: 'З’єднання',
    text: '**Послідовне:** струм однаковий, напруги й опори додаються.\n\n= R = R₁ + R₂\n\n**Паралельне:** напруга однакова, струми додаються.\n\n= 1/R = 1/R₁ + 1/R₂',
  },
  { title: 'Подільник напруги', text: '= U_вих = U × R2 / (R1 + R2)' },
  { title: 'Резистор для світлодіода', text: '= R = (U − U_LED) / I\n\nЧервоний ≈ 2 В, синій і білий ≈ 3 В, струм — до 20 мА.' },
  { title: 'Конденсатор', text: '= τ = R × C\n\nЗа τ — заряд на 63 %, за 5τ — майже повністю.' },
  { title: 'Префікси', text: '• мк — мільйонна: 1 мкФ = 0,000001 Ф\n• м — тисячна: 1 мА = 0,001 А\n• к — тисяча: 1 кОм = 1000 Ом\n• М — мільйон: 1 МОм = 1 000 000 Ом' },
  { title: 'Кольори провідників', text: '• L, фаза — коричневий (чорний, сірий)\n• N, нуль — синій\n• PE, заземлення — жовто-зелений\n\nКольорам у старих будинках не довіряй: перевіряй індикатором.' },
  {
    title: 'Кабель і автомат (мідь, квартира)',
    text: '• 1,5 мм² — освітлення, автомат 10 А\n• 2,5 мм² — розетки, автомат 16 А\n• 4–6 мм² — плита, бойлер — за розрахунком\n\nАвтомат добирають за кабелем. ПЗВ на 30 мА — захист людини від витоку.',
  },
  { title: 'Мережа', text: '• 230 В, 50 Гц — між фазою й нулем\n• 400 В — між двома фазами трифазної мережі' },
  {
    title: 'Перед роботою',
    text: '• Вимкнути напругу\n• Убезпечити від помилкового ввімкнення\n• Перевірити відсутність напруги\n• Накласти заземлення\n• Огородити робоче місце\n\nЕкстрені служби: 101 рятувальники, 102 поліція, 103 швидка, 104 газова, 112 єдиний номер.',
  },
];

export function ReferenceScreen({ onBack }: { onBack: () => void }) {
  const styles = useStyles();
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <ScreenHeader title="Довідник" onBack={onBack} />
      {SECTIONS.map((s) => (
        <View key={s.title} style={styles.card}>
          <Text style={styles.title}>{s.title}</Text>
          <RichText text={s.text} />
        </View>
      ))}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: {
    padding: 20,
    gap: 12,
  },
  card: {
    gap: 10,
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.cardDim,
  },
  title: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '800',
  },
}));
