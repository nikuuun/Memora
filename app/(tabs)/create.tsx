import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Keyboard, LayoutAnimation, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LikedButton, TabHeader } from '../../src/components/TabHeader';
import { Text, TextInput } from '../../src/components/Text';
import { TopCard } from '../../src/components/TopCard';
import { CATEGORIES, COMING_SOON, loadSamplePhotos, samplesFor, searchTemplates } from '../../src/create/categories';
import { TemplateCard } from '../../src/create/TemplateCard';
import { TEMPLATES } from '../../src/create/templates';
import { useDbQuery } from '../../src/library/useDbQuery';
import { colors, fonts, radius, space } from '../../src/theme';

const ROW_HEIGHT = 180;

/** Create: the Story Studio, then templates grouped by aesthetic. */
export default function CreateScreen() {
  const samples = useDbQuery(() => loadSamplePhotos(), []) ?? [];
  const [mood, setMood] = useState('');
  const [idea, setIdea] = useState<string | null>(null);

  const submit = () => {
    if (!mood.trim()) return;
    Keyboard.dismiss();
    LayoutAnimation.easeInEaseOut();
    setIdea(mood.trim());
  };
  const matches = idea ? searchTemplates(idea) : [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TabHeader title="create" right={<LikedButton />} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.pad}>
          <TopCard label="story studio" title="What should this memory " em="feel like?">
            <View style={styles.prompt}>
              <TextInput
                value={mood}
                onChangeText={setMood}
                onSubmitEditing={submit}
                placeholder="Dreamy, warm, a little nostalgic…"
                placeholderTextColor={colors.muted}
                returnKeyType="go"
                style={styles.promptInput}
                accessibilityLabel="Describe the mood of your story"
              />
              <Pressable style={styles.go} onPress={submit} accessibilityLabel="Start a story">
                <Ionicons name="arrow-forward" size={18} color={colors.card} />
              </Pressable>
            </View>
          </TopCard>
          {idea && !matches.length ? (
            <View style={styles.idea}>
              <Text style={styles.ideaText}>“{idea}”</Text>
              <Text style={styles.ideaNote}>
                No templates match that yet. Try a mood like dreamy, clean or y2k, or pick one below.
              </Text>
            </View>
          ) : null}
        </View>

        {idea && matches.length ? (
          <View style={styles.category}>
            <View style={[styles.catHead, styles.pad]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.catName}>For “{idea}”</Text>
                <Text style={styles.catBlurb}>
                  {matches.length === 1 ? '1 template' : `${matches.length} templates`}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  LayoutAnimation.easeInEaseOut();
                  setIdea(null);
                  setMood('');
                }}
                style={styles.all}
                accessibilityLabel="Clear search"
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {matches.map((t) => (
                <TemplateCard
                  key={t.id}
                  template={t}
                  height={ROW_HEIGHT}
                  photos={samplesFor(samples, TEMPLATES.indexOf(t), t.slots)}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {CATEGORIES.map((cat) => (
          <View key={cat.id} style={styles.category}>
            <View style={[styles.catHead, styles.pad]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.catName}>{cat.name}</Text>
                <Text style={styles.catBlurb}>{cat.blurb}</Text>
              </View>
              <Pressable
                onPress={() => router.push({ pathname: '/create/category/[cat]', params: { cat: cat.id } })}
                style={styles.all}
                accessibilityLabel={`See all ${cat.name} templates`}
              >
                <Ionicons name="arrow-forward" size={20} color={colors.text} />
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {cat.templates.map((t) => (
                <TemplateCard
                  key={t.id}
                  template={t}
                  height={ROW_HEIGHT}
                  photos={samplesFor(samples, TEMPLATES.indexOf(t), t.slots)}
                />
              ))}
            </ScrollView>
          </View>
        ))}

        <View style={[styles.category, styles.pad]}>
          <Text style={[styles.catName, { color: colors.muted }]}>{COMING_SOON.name}</Text>
          <Text style={styles.catBlurb}>{COMING_SOON.blurb}</Text>
          <View style={styles.soonRow}>
            <View style={styles.soon} />
            <View style={styles.soon} />
            <View style={styles.soon} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingBottom: space.xl },
  pad: { paddingHorizontal: space.lg },
  prompt: {
    minHeight: 54,
    paddingLeft: 14,
    paddingRight: 5,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(73,66,54,0.12)',
    backgroundColor: '#F6F2E8',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  promptInput: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: 12 },
  go: { width: 44, height: 44, borderRadius: 10, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  idea: { marginTop: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  ideaText: { fontFamily: fonts.serifItalic, fontSize: 18, lineHeight: 25, color: colors.text },
  ideaNote: { fontSize: 13, lineHeight: 19, color: colors.muted, marginTop: 6 },

  category: { marginTop: 26 },
  catHead: { flexDirection: 'row', alignItems: 'center' },
  catName: { fontFamily: fonts.serif, fontSize: 21, color: colors.text },
  catBlurb: { fontSize: 12, color: colors.muted, marginTop: 1 },
  all: { width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' },
  row: { paddingHorizontal: space.lg, gap: space.md, paddingTop: 10, alignItems: 'flex-start' },
  soonRow: { flexDirection: 'row', gap: space.md, marginTop: 10 },
  soon: { width: 120, height: 120, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#CFC6B3' },
});
