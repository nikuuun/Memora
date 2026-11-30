import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackTitle, TabHeader } from '../src/components/TabHeader';
import { Text } from '../src/components/Text';
import { Sparkle, TopCard } from '../src/components/TopCard';
import { WholeImage } from '../src/components/WholeImage';
import { dayKey, loadEntry, loadJournalWeek, loadMonth, longestStreak, type MonthDay } from '../src/journal/journal';
import { useDbQuery } from '../src/library/useDbQuery';
import { colors, eyebrowStyle, fonts, radius, space } from '../src/theme';

const GAP = 6;

/** The journal: your streak, a month of days (with that day's photo), and the chosen day's entry. */
export default function JournalScreen() {
  const now = new Date();
  const today = dayKey(now);
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [selected, setSelected] = useState(today);

  const week = useDbQuery(() => loadJournalWeek(), []);
  const longest = useDbQuery(longestStreak, []);
  const month = useDbQuery(() => loadMonth(cursor.y, cursor.m), [cursor.y, cursor.m]);
  const entry = useDbQuery(() => loadEntry(selected), [selected]);

  // Weeks of seven, Monday first, padded with blanks so every row has seven equal cells.
  const blanks = (new Date(cursor.y, cursor.m, 1).getDay() + 6) % 7;
  const cells: (MonthDay | null)[] = [...Array<null>(blanks).fill(null), ...(month ?? [])];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const isThisMonth = cursor.y === now.getFullYear() && cursor.m === now.getMonth();
  const monthName = new Date(cursor.y, cursor.m, 1).toLocaleDateString('en-US', {
    month: 'long',
    ...(cursor.y !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
  const shift = (by: number) => {
    LayoutAnimation.easeInEaseOut();
    setCursor((c) => {
      const d = new Date(c.y, c.m + by, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };

  const streak = week?.streak ?? 0;
  const selectedLabel = new Date(`${selected}T12:00:00`)
    .toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    .toUpperCase();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TabHeader title={<BackTitle title="journal" />} />
      <ScrollView contentContainerStyle={styles.content}>
        <TopCard label="streak" title={streak === 1 ? '1 day ' : `${streak} days `} em="in a row">
          <Text style={styles.longest}>
            {longest ? `Longest streak: ${longest} ${longest === 1 ? 'day' : 'days'}` : 'Write a line or take a photo to start one.'}
          </Text>
        </TopCard>

        <View style={styles.monthRow}>
          <Text style={styles.month}>{monthName}</Text>
          <View style={{ flexDirection: 'row' }}>
            <Pressable onPress={() => shift(-1)} style={styles.arrow} accessibilityLabel="Previous month">
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </Pressable>
            <Pressable
              onPress={() => shift(1)}
              disabled={isThisMonth}
              style={styles.arrow}
              accessibilityLabel="Next month"
            >
              <Ionicons name="chevron-forward" size={20} color={isThisMonth ? colors.line : colors.text} />
            </Pressable>
          </View>
        </View>

        <View style={styles.week}>
          {'MTWTFSS'.split('').map((l, i) => (
            <Text key={`w${i}`} style={styles.weekday}>
              {l}
            </Text>
          ))}
        </View>
        {weeks.map((week, w) => (
          <View key={w} style={styles.week}>
            {week.map((d, i) => {
              if (!d) return <View key={`b${i}`} style={styles.cell} />;
              const future = d.day > today;
              const isSelected = d.day === selected;
              return (
                <Pressable
                  key={d.day}
                  disabled={future}
                  onPress={() => setSelected(d.day)}
                  accessibilityLabel={`${d.date}${d.photo ? ', photo' : ''}${d.note ? ', note' : ''}`}
                  style={[
                    styles.cell,
                    styles.day,
                    !future && { backgroundColor: d.note && !d.photo ? colors.studio : colors.surface },
                    d.day === today && styles.today,
                    isSelected && styles.selected,
                  ]}
                >
                  {d.photo ? <Image source={{ uri: d.photo }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
                  {d.note && !d.photo ? (
                    <View style={styles.noteStar}>
                      <Sparkle size={9} />
                    </View>
                  ) : null}
                  <Text style={[styles.dayNum, d.photo && styles.dayNumOnPhoto, future && { color: colors.line }]}>
                    {d.date}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}

        <View style={styles.entry}>
          <Text style={eyebrowStyle}>{selectedLabel}</Text>
          {entry?.shots.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.shots} contentContainerStyle={{ gap: space.sm }}>
              {entry.shots.map((s) => (
                <WholeImage key={s.id} uri={s.developedUri} height={150} />
              ))}
            </ScrollView>
          ) : null}
          {entry?.note ? (
            <Text style={styles.note}>{entry.note}</Text>
          ) : (
            <Text style={styles.empty}>
              {entry?.shots.length ? 'No note this day.' : selected === today ? 'Nothing yet today.' : 'Nothing saved this day.'}
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.lg, paddingBottom: 40 },
  longest: { fontSize: 13, fontWeight: '600', color: '#5F5D55' },

  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22 },
  month: { fontFamily: fonts.serif, fontSize: 21, color: colors.text },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  week: { flexDirection: 'row', gap: GAP, marginTop: GAP },
  weekday: { flex: 1, textAlign: 'center', fontSize: 10, fontWeight: '700', color: '#8F8A7E' },
  cell: { flex: 1, aspectRatio: 1 },
  day: { borderRadius: radius.sm, overflow: 'hidden', justifyContent: 'flex-end', padding: 4 },
  today: { borderWidth: 2, borderColor: colors.brown },
  selected: { borderWidth: 2, borderColor: colors.text },
  noteStar: { position: 'absolute', top: 5, right: 5 },
  dayNum: { fontSize: 11, fontWeight: '700', color: colors.muted },
  dayNumOnPhoto: { color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 3 },

  entry: {
    marginTop: 18,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  shots: { marginTop: space.md },
  note: { fontSize: 15, lineHeight: 22, color: colors.text, marginTop: space.md },
  empty: { fontSize: 14, color: colors.muted, marginTop: space.md },
});
