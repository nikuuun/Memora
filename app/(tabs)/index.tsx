import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { LayoutAnimation, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TabHeader } from '../../src/components/TabHeader';
import { Text, TextInput } from '../../src/components/Text';
import { CardButton, Sparkle, TopCard } from '../../src/components/TopCard';
import { listShots } from '../../src/digicam/shots';
import { dayKey, getNote, loadJournalWeek, loadOnThisDay, promptFor, saveNote } from '../../src/journal/journal';
import { useDbQuery } from '../../src/library/useDbQuery';
import { PermissionGate } from '../../src/photos/PermissionGate';
import { colors, fonts, radius, space, titleStyle } from '../../src/theme';

/** Tallest a memory photo gets, as a multiple of the screen width (portrait photos). */
const MAX_TALL = 1.25;

/** Home is today's journal page: the prompt and today's photos, a line about the day, then memories. */
export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TabHeader
        title={
          <View style={styles.logo}>
            <Text style={titleStyle}>memora</Text>
            <Sparkle size={16} />
          </View>
        }
        right={
          // Profile screen comes with the journal (step 5).
          <View style={styles.avatar} accessible accessibilityLabel="Profile, coming soon">
            <Ionicons name="person" size={18} color={colors.muted} />
          </View>
        }
      />
      <PermissionGate>
        <Home />
      </PermissionGate>
    </SafeAreaView>
  );
}

function Home() {
  const now = new Date();
  const today = dayKey(now);
  const prompt = promptFor(now);
  const date = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const journalY = useRef(0);

  return (
    <ScrollView
      ref={scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Text style={styles.date}>{date}</Text>

      <TopCard label="daily prompt" title={prompt.title} em={prompt.em} style={{ marginTop: space.md }}>
        <CardButton label="Open camera  →" onPress={() => router.navigate('/camera')} />
      </TopCard>
      <TodaysShots today={today} />

      <View onLayout={(e) => (journalY.current = e.nativeEvent.layout.y)}>
        <Journal
          today={today}
          // Keep the note above the keyboard.
          onFocus={() => setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, journalY.current - 12), animated: true }), 150)}
        />
      </View>

      <OnThisDay />
    </ScrollView>
  );
}

/** An image shown whole, at its own shape, `height` points tall (or `width` wide). */
function WholeImage({ uri, height, width, maxHeight }: { uri: string; height?: number; width?: number; maxHeight?: number }) {
  const [ratio, setRatio] = useState<number | null>(null);
  const style = width
    ? { width, height: Math.min(ratio ? width / ratio : width, maxHeight ?? Infinity) }
    : { height: height!, width: height! * (ratio ?? 0.75) };
  return (
    <Image
      source={{ uri }}
      style={[styles.whole, style]}
      contentFit="contain"
      transition={120}
      onLoad={(e) => {
        const r = e.source.width / e.source.height;
        if (r && Number.isFinite(r) && r !== ratio) setRatio(r);
      }}
    />
  );
}

/** Photos taken with the Memora camera today, whole, in a row under the prompt. */
function TodaysShots({ today }: { today: string }) {
  const shots = useDbQuery(() => listShots(12), []);
  const todays = (shots ?? []).filter((s) => dayKey(new Date(s.created)) === today);
  if (!todays.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.shots} contentContainerStyle={styles.shotsRow}>
      {todays.map((s) => (
        <WholeImage key={s.id} uri={s.developedUri} height={96} />
      ))}
    </ScrollView>
  );
}

function Journal({ today, onFocus }: { today: string; onFocus: () => void }) {
  const week = useDbQuery(() => loadJournalWeek(), []);
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState('');
  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  useEffect(() => {
    getNote(today).then((n) => {
      setNote(n);
      setSaved(n);
    });
  }, [today]);

  const save = async () => {
    if (note.trim() === saved.trim()) return;
    const wasDone = week?.days.find((d) => d.today)?.done;
    await saveNote(today, note);
    setSaved(note);
    if (!wasDone && note.trim()) pop.set(withSequence(withSpring(1.6, { damping: 6 }), withSpring(1)));
  };

  const streak = week?.streak ?? 0;

  return (
    <>
      <View style={styles.sectionRow}>
        <Text style={styles.section}>Journal</Text>
        <Text style={[styles.sectionNote, streak > 0 && { color: colors.brown }]}>
          {streak > 0 ? `${streak}-day streak` : 'Start a streak'}
        </Text>
      </View>
      <View style={styles.journal}>
        <View style={styles.week}>
          {(week?.days ?? []).map((d, i) => (
            <View key={i} style={styles.day}>
              <Text style={[styles.dayLetter, d.today && { color: colors.text }]}>{d.letter}</Text>
              <Animated.View style={d.today ? popStyle : undefined}>
                <Sparkle size={15} color={d.done ? colors.brown : d.today ? '#C9A994' : '#D6CCB9'} />
              </Animated.View>
            </View>
          ))}
        </View>
        <TextInput
          value={note}
          onChangeText={setNote}
          onFocus={onFocus}
          onBlur={save}
          onSubmitEditing={save}
          placeholder="One line about your day…"
          placeholderTextColor={colors.muted}
          returnKeyType="done"
          maxLength={140}
          style={styles.input}
          accessibilityLabel="Today's journal note"
        />
      </View>
    </>
  );
}

function OnThisDay() {
  const { width } = useWindowDimensions();
  const photos = useDbQuery(() => loadOnThisDay(), []);
  const [page, setPage] = useState(0);
  const pageWidth = width - space.lg * 2;
  const thisYear = new Date().getFullYear();
  const shown = photos?.[page];
  const ago = shown ? thisYear - shown.year : 0;

  return (
    <>
      <View style={styles.sectionRow}>
        <Text style={styles.section}>On this day</Text>
        {shown ? <Text style={styles.sectionNote}>{ago === 1 ? '1 year ago' : `${ago} years ago`}</Text> : null}
      </View>
      {photos && photos.length === 0 ? (
        <View style={styles.emptyDay}>
          <Text style={styles.emptyText}>Nothing from this day yet. Take one today and it’ll be here next year.</Text>
        </View>
      ) : (
        <>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => {
              LayoutAnimation.easeInEaseOut();
              setPage(Math.round(e.nativeEvent.contentOffset.x / pageWidth));
            }}
          >
            {(photos ?? []).map((p, i) => (
              // Only the current photo sets the height, so the row fits it exactly.
              <View key={p.id} style={{ width: pageWidth, height: i === page ? undefined : 1, alignItems: 'center' }}>
                <WholeImage uri={p.uri} width={pageWidth} maxHeight={pageWidth * MAX_TALL} />
              </View>
            ))}
          </ScrollView>
          {photos && photos.length > 1 ? (
            <View style={styles.dots}>
              {photos.map((p, i) => (
                <View key={p.id} style={[styles.dot, i === page && styles.dotOn]} />
              ))}
            </View>
          ) : null}
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.brown,
  },
  content: { paddingHorizontal: space.lg, paddingBottom: 40 },
  date: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, letterSpacing: -0.4, color: colors.text },

  shots: { marginTop: space.md, marginHorizontal: -space.lg },
  shotsRow: { paddingHorizontal: space.lg, gap: space.sm },
  whole: { borderRadius: radius.md, backgroundColor: colors.surface },

  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginBottom: 8 },
  section: { fontFamily: fonts.serif, fontSize: 21, color: colors.text },
  sectionNote: { fontSize: 13, fontWeight: '600', color: colors.muted },

  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#CFC6B3' },
  dotOn: { width: 18, backgroundColor: colors.text },
  emptyDay: { borderRadius: radius.md, backgroundColor: colors.surface, padding: space.lg },
  emptyText: { fontSize: 13, lineHeight: 19, color: colors.muted },

  journal: {
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: space.lg,
    paddingTop: 12,
    paddingBottom: 14,
  },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { width: 30, alignItems: 'center', gap: 4 },
  dayLetter: { fontSize: 10, fontWeight: '700', color: '#8F8A7E' },
  input: {
    marginTop: 10,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    fontSize: 14,
    color: colors.text,
  },
});
