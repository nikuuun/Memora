import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCameraSettings } from '../src/camera/settings';
import { classifierConfigured } from '../src/classify/client';
import { clearSmartKeywords, setSmartKeywords, useClassifier } from '../src/classify/runner';
import { BackTitle, TabHeader } from '../src/components/TabHeader';
import { Text, TextInput } from '../src/components/Text';
import * as ImagePicker from 'expo-image-picker';

import { countLiked, countShots } from '../src/digicam/shots';
import { inExpoGo, signIn, useAuth } from '../src/drive/auth';
import { countNotes, loadJournalWeek } from '../src/journal/journal';
import { useDbQuery } from '../src/library/useDbQuery';
import { cleanUsername, loadProfile, saveName, saveProfilePhoto, saveUsername, useProfile } from '../src/profile/profile';
import { afterSignIn, afterSignOut } from '../src/shared/store';
import { colors, eyebrowStyle, fonts, radius, space } from '../src/theme';

/** Profile: who you are, your stuff, and the app's settings. */
export default function ProfileScreen() {
  const account = useAuth((s) => s.account);
  const smart = useClassifier((s) => s.enabled);
  const camera = useCameraSettings();
  const profile = useProfile();
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);

  const shots = useDbQuery(countShots, []);
  const liked = useDbQuery(countLiked, []);
  const notes = useDbQuery(countNotes, []);
  const week = useDbQuery(() => loadJournalWeek(), []);

  useEffect(() => {
    loadProfile().then(() => {
      setName(useProfile.getState().name);
      setUsername(useProfile.getState().username);
    });
  }, []);

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (res.canceled || !res.assets[0]) return;
    try {
      await saveProfilePhoto(res.assets[0].uri);
    } catch (e) {
      Alert.alert('Couldn’t use that photo', e instanceof Error ? e.message : 'Please try another one.');
    }
  };

  const google = async () => {
    if (account) {
      Alert.alert(account.name ?? 'Google account', `Signed in as ${account.email}.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: () => void afterSignOut() },
      ]);
      return;
    }
    if (inExpoGo) {
      Alert.alert('Needs the Memora app build', 'Google sign-in can’t return to Expo Go. It works in the Memora development build.');
      return;
    }
    try {
      if (await signIn()) await afterSignIn();
    } catch (e) {
      Alert.alert('Couldn’t sign in', e instanceof Error ? e.message : 'Please try again.');
    }
  };

  const toggleSmart = (on: boolean) => {
    if (on) return void setSmartKeywords(true);
    Alert.alert('Turn off smart keywords?', 'This also removes the keywords it already found on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Turn off', style: 'destructive', onPress: () => void clearSmartKeywords() },
    ]);
  };

  const initial = (name.trim() || account?.name || '').charAt(0).toUpperCase();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TabHeader title={<BackTitle title="profile" />} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.me}>
          <Pressable onPress={pickPhoto} accessibilityLabel="Change profile photo">
            <View style={styles.avatar}>
              {profile.photo || account?.picture ? (
                <Image source={{ uri: profile.photo || account?.picture }} style={StyleSheet.absoluteFill} />
              ) : initial ? (
                <Text style={styles.initial}>{initial}</Text>
              ) : (
                <Ionicons name="person" size={28} color={colors.muted} />
              )}
            </View>
            <View style={styles.camBadge}>
              <Ionicons name="camera" size={12} color={colors.card} />
            </View>
          </Pressable>
          <View style={{ flex: 1 }}>
            <TextInput
              value={name}
              onChangeText={setName}
              onBlur={() => void saveName(name)}
              placeholder="Your name"
              placeholderTextColor={colors.muted}
              style={styles.name}
              returnKeyType="done"
              accessibilityLabel="Your name"
            />
            <View style={styles.userRow}>
              <Text style={styles.at}>@</Text>
              <TextInput
                value={username}
                onChangeText={(u) => setUsername(cleanUsername(u))}
                onBlur={() => void saveUsername(username)}
                placeholder="username"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.username}
                returnKeyType="done"
                accessibilityLabel="Your username"
              />
            </View>
            {account ? <Text style={styles.sub}>{account.email}</Text> : null}
          </View>
        </View>

        <View style={styles.stats}>
          <Stat value={shots} label="shots" />
          <Stat value={week?.streak} label="day streak" />
          <Stat value={notes} label="notes" />
        </View>

        <Text style={styles.label}>YOUR STUFF</Text>
        <View style={styles.group}>
          <Row icon="heart-outline" label="Liked" value={liked ? String(liked) : undefined} onPress={() => router.push('/liked')} />
          <Row icon="calendar-outline" label="Journal" onPress={() => router.push('/journal')} />
          <Row icon="camera-outline" label="Roll" onPress={() => router.push('/roll')} last />
        </View>

        <Text style={styles.label}>SETTINGS</Text>
        <View style={styles.group}>
          <Row label="Google account" value={account ? 'Signed in' : 'Sign in'} onPress={google} />
          {classifierConfigured ? (
            <Row label="Smart keywords" right={<Switch value={!!smart} onValueChange={toggleSmart} trackColor={{ true: colors.brown }} />} />
          ) : null}
          <Row
            label="Date stamp on new photos"
            right={<Switch value={camera.dateStamp} onValueChange={(v) => camera.set({ dateStamp: v })} trackColor={{ true: colors.brown }} />}
          />
          <Row
            label="Camera shutter sound"
            right={<Switch value={camera.shutterSound} onValueChange={(v) => camera.set({ shutterSound: v })} trackColor={{ true: colors.brown }} />}
          />
          <Row label="Photo access" value="Settings" onPress={() => Linking.openSettings()} />
          <Row label="Appearance" value="Light · dark soon" last />
        </View>

        <View style={[styles.group, { marginTop: space.md }]}>
          <Row label="About Memora" value={`v${Constants.expoConfig?.version ?? '1.0.0'}`} last />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ value, label }: { value: number | undefined; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value ?? '–'}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Row({
  icon,
  label,
  value,
  right,
  onPress,
  last,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  right?: ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, !last && styles.rowLine, pressed && { backgroundColor: colors.surface }]}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      {icon ? (
        <View style={styles.icon}>
          <Ionicons name={icon} size={17} color={colors.brown} />
        </View>
      ) : null}
      <Text style={styles.rowLabel}>{label}</Text>
      {right ?? (
        <View style={styles.rowRight}>
          {value ? <Text style={styles.rowValue}>{value}</Text> : null}
          {onPress ? <Ionicons name="chevron-forward" size={16} color={colors.muted} /> : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.lg, paddingBottom: 40 },

  me: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 4 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: colors.studio,
    borderWidth: 2,
    borderColor: colors.brown,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontFamily: fonts.serif, fontSize: 26, color: colors.brown },
  camBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    borderWidth: 2,
    borderColor: colors.bg,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.brown,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontFamily: fonts.serif, fontSize: 22, color: colors.text, paddingVertical: 2 },
  userRow: { flexDirection: 'row', alignItems: 'center' },
  at: { fontSize: 14, fontWeight: '600', color: colors.muted },
  username: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.text, paddingVertical: 2 },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },

  stats: { flexDirection: 'row', gap: space.sm, marginTop: space.lg },
  stat: { flex: 1, padding: space.md, borderRadius: radius.md, backgroundColor: colors.studio },
  statValue: { fontFamily: fonts.serif, fontSize: 22, color: colors.text },
  statLabel: { fontSize: 12, fontWeight: '600', color: '#5F5D55', marginTop: 2 },

  label: { ...eyebrowStyle, marginTop: 24, marginBottom: 8 },
  group: { borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  row: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  icon: { width: 30, height: 30, borderRadius: 8, backgroundColor: colors.studio, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowValue: { fontSize: 13, color: colors.muted },
});
