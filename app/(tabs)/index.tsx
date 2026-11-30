import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, LayoutAnimation, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TabHeader } from '../../src/components/TabHeader';
import { Text, TextInput } from '../../src/components/Text';
import { CardButton, Sparkle, TopCard } from '../../src/components/TopCard';
import { ShotThumb } from '../../src/components/ShotThumb';
import { listShots } from '../../src/digicam/shots';
import { useAuth } from '../../src/drive/auth';
import { Envelope, SealingEnvelope } from '../../src/journal/Envelope';
import { loadProfile, useProfile } from '../../src/profile/profile';
import { dayKey, getNote, loadJournalWeek, loadOnThisDay, promptFor, saveNote } from '../../src/journal/journal';
import { useDbQuery } from '../../src/library/useDbQuery';
import { PermissionGate } from '../../src/photos/PermissionGate';
import { colors, fonts, radius, space, titleStyle } from '../../src/theme';

/** Polaroid frame around "on this day" photos: side/top border and the deeper bottom (in points). */
const FRAME = 10;
const FRAME_BOTTOM = 52;
/** Tallest a memory photo gets, as a multiple of the available width; taller photos get a narrower polaroid. */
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
        right={<ProfileButton />}
      />
      <PermissionGate>
        <Home />
      </PermissionGate>
    </SafeAreaView>
  );
}

/** Your profile photo (or your Google photo, or a person icon), ringed in brown. Opens Profile. */
function ProfileButton() {
  const google = useAuth((s) => s.account?.picture);
  const mine = useProfile((s) => s.photo);
  const picture = mine || google;
  useEffect(() => {
    if (!useProfile.getState().loaded) void loadProfile();
  }, []);
  return (
    <Pressable onPress={() => router.push('/profile')} hitSlop={6} accessibilityLabel="Your profile" style={styles.avatar}>
      {picture ? (
        <Image source={{ uri: picture }} style={StyleSheet.absoluteFill} />
      ) : (
        <Ionicons name="person" size={18} color={colors.muted} />
      )}
    </Pressable>
  );
}

function Home() {
  const now = new Date();
  const today = dayKey(now);
  const prompt = promptFor(now);
  const date = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const journalY = useRef(0);

  return (
    <ScrollView
      ref={scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Text style={styles.tagline}>
        Your memories, <Text style={styles.em}>beautifully told.</Text>
      </Text>

      <TopCard label="daily prompt" aside={date} title={prompt.title} em={prompt.em} style={{ marginTop: space.lg }}>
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

/**
 * A memory as a polaroid: the whole photo in a cream frame with a deep, empty
 * bottom edge. The photo sets the frame's shape, so it always fills it; very
 * tall photos get a narrower polaroid.
 */
function Polaroid({ uri, width }: { uri: string; width: number }) {
  const [ratio, setRatio] = useState(4 / 3);
  const maxPhotoH = (width - FRAME * 2) * MAX_TALL;
  const photoW = Math.min(width - FRAME * 2, maxPhotoH * ratio);
  const photoH = photoW / ratio;
  return (
    <View style={[styles.polaroid, { width: photoW + FRAME * 2 }]}>
      <View style={{ width: photoW, height: photoH, borderRadius: 2, overflow: 'hidden' }}>
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={120}
          onLoad={(e) => {
            const r = e.source.width / e.source.height;
            if (r && Number.isFinite(r)) setRatio(r);
          }}
        />
      </View>
    </View>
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
        <ShotThumb key={s.id} uri={s.developedUri} height={120} />
      ))}
    </ScrollView>
  );
}

function Journal({ today, onFocus }: { today: string; onFocus: () => void }) {
  const week = useDbQuery(() => loadJournalWeek(), []);
  const [note, setNote] = useState('');
  // A saved note is "sealed": folded away until you open it again.
  const [editing, setEditing] = useState(true);
  // While true, the envelope animation plays (letter in, flap shut, wax seal).
  const [sealing, setSealing] = useState(false);
  const [wasDone, setWasDone] = useState(false);
  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  useEffect(() => {
    getNote(today).then((n) => {
      setNote(n);
      setEditing(!n);
    });
  }, [today]);

  const seal = async () => {
    const text = note.trim();
    if (!text) return;
    setWasDone(!!week?.days.find((d) => d.today)?.done);
    await saveNote(today, text);
    Keyboard.dismiss();
    LayoutAnimation.easeInEaseOut();
    setNote(text);
    setSealing(true);
  };

  // After the envelope animation: fold it away into the sealed bar.
  const sealed = () => {
    LayoutAnimation.easeInEaseOut();
    setSealing(false);
    setEditing(false);
    if (!wasDone) pop.set(withSequence(withSpring(1.6, { damping: 6 }), withSpring(1)));
  };

  const reopen = () => {
    LayoutAnimation.easeInEaseOut();
    setEditing(true);
  };

  const streak = week?.streak ?? 0;

  return (
    <>
      <View style={styles.sectionRow}>
        <Text style={styles.section}>Journal</Text>
        <Pressable onPress={() => router.push('/journal')} hitSlop={10} accessibilityLabel="Open your journal">
          <Text style={[styles.sectionNote, streak > 0 && { color: colors.brown }]}>
            {streak > 0 ? `${streak}-day streak  →` : 'Your journal  →'}
          </Text>
        </Pressable>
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
        {sealing ? (
          <SealingEnvelope note={note} onDone={sealed} />
        ) : editing ? (
          <View style={styles.entry}>
            <TextInput
              value={note}
              onChangeText={setNote}
              onFocus={onFocus}
              onSubmitEditing={seal}
              placeholder="One line about your day…"
              placeholderTextColor={colors.muted}
              returnKeyType="done"
              maxLength={140}
              style={styles.input}
              accessibilityLabel="Today's journal note"
            />
            <Pressable
              onPress={seal}
              disabled={!note.trim()}
              style={[styles.seal, !note.trim() && { opacity: 0.35 }]}
              accessibilityLabel="Seal today's note"
            >
              <Ionicons name="lock-closed" size={14} color={colors.card} />
              <Text style={styles.sealText}>Seal</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.sealed}>
            <Envelope width={30} />
            <Text style={styles.sealedText}>Sealed for today</Text>
            <Pressable onPress={reopen} hitSlop={8} style={styles.open} accessibilityLabel="Open today's note">
              <Text style={styles.openText}>Open</Text>
            </Pressable>
          </View>
        )}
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
                <Polaroid uri={p.uri} width={pageWidth} />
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
    overflow: 'hidden',
  },
  content: { paddingHorizontal: space.lg, paddingBottom: 40 },
  tagline: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, letterSpacing: -0.4, color: colors.text },
  em: { fontFamily: fonts.serifItalic, color: colors.brown },

  shots: { marginTop: space.md, marginHorizontal: -space.lg },
  shotsRow: { paddingHorizontal: space.lg, gap: space.sm },

  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginBottom: 8 },
  section: { fontFamily: fonts.serif, fontSize: 21, color: colors.text },
  sectionNote: { fontSize: 13, fontWeight: '600', color: colors.muted },

  polaroid: {
    paddingTop: FRAME,
    paddingHorizontal: FRAME,
    paddingBottom: FRAME_BOTTOM,
    borderRadius: 6,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    shadowColor: '#25251F',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    marginVertical: 6,
  },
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
  entry: { flexDirection: 'row', gap: space.sm, marginTop: 10 },
  seal: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.text,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sealText: { fontSize: 14, fontWeight: '700', color: colors.card },
  sealed: {
    marginTop: 10,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.studio,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 14,
  },
  sealedText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.text },
  open: { height: 44, paddingHorizontal: 14, justifyContent: 'center' },
  openText: { fontSize: 14, fontWeight: '700', color: colors.brown },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    fontSize: 14,
    color: colors.text,
  },
});
