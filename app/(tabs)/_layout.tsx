import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Tabs } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';

const tabs = [
  { name: 'index', title: 'Scan', icon: 'qr-code-scanner' },
  { name: 'two', title: 'Catalog', icon: 'inventory-2' },
  { name: 'add', title: 'Add', icon: 'add-box' },
] as const;

export default function TabLayout() {
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryContainer,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarActiveBackgroundColor: 'transparent',
        tabBarInactiveBackgroundColor: 'transparent',
        tabBarButton: ({ href: _href, ...props }) => (
          <Pressable {...props} android_ripple={{ color: 'transparent' }} />
        ),
        tabBarStyle: {
          backgroundColor: colors.surfaceLowest,
          borderTopColor: 'rgba(195, 198, 209, 0.6)',
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
        },
      }}>
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, size }) => (
              <MaterialIcons name={tab.icon} color={color} size={size} />
            ),
            tabBarLabel: ({ color, focused }) => (
              <View style={styles.labelWrap}>
                <Text style={[styles.label, { color }]}>{tab.title}</Text>
                <View style={[styles.indicator, focused && styles.indicatorActive]} />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  labelWrap: {
    alignItems: 'center',
    marginTop: 2,
  },
  label: {
    fontFamily: 'IBMPlexSans_500Medium',
    fontSize: 11,
    lineHeight: 14,
  },
  indicator: {
    marginTop: 3,
    width: 18,
    height: 2,
    borderRadius: 1,
    backgroundColor: 'transparent',
  },
  indicatorActive: {
    backgroundColor: colors.primaryContainer,
  },
});
