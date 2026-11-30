import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';

import { colors, fonts } from '../../src/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const icon = (name: IconName) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} color={color as string} size={size} />;
  };

/** The camera sits in the middle and always stays dark, so it reads as the main action. */
function CameraIcon({ size }: { size: number }) {
  return <Ionicons name="camera-outline" color={colors.text} size={size} />;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'home', tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen name="create" options={{ title: 'create', tabBarIcon: icon('albums-outline') }} />
      <Tabs.Screen
        name="camera"
        options={{ title: 'camera', tabBarIcon: CameraIcon, tabBarInactiveTintColor: colors.text }}
      />
      <Tabs.Screen name="clean" options={{ title: 'clean', tabBarIcon: icon('sparkles-outline') }} />
      <Tabs.Screen name="shared" options={{ title: 'shared', tabBarIcon: icon('people-outline') }} />
    </Tabs>
  );
}
