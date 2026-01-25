import React, { useEffect } from 'react';
import { Tabs } from 'expo-router';
import { View, StyleSheet, Platform, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withRepeat, 
  withTiming, 
  withSequence,
  Easing 
} from 'react-native-reanimated';
import { COLORS } from '../../src/components/ui';

const TAB_BAR_HEIGHT = Platform.OS === 'ios' ? 88 : 72;
const CAPTURE_BUTTON_SIZE = 64;

// ========================================
// ANIMATED CAPTURE BUTTON (Breathing Effect)
// ========================================
const AnimatedCaptureButton = ({ focused }: { focused: boolean }) => {
  const scale = useSharedValue(1);
  const glowOpacity = useSharedValue(0.3);

  useEffect(() => {
    scale.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.6, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.25, { duration: 1800, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: focused ? 1.12 : scale.value }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  return (
    <View style={styles.captureButtonWrapper}>
      <Animated.View style={[styles.captureGlow, glowStyle]} />
      <Animated.View style={animatedStyle}>
        <TouchableOpacity 
          style={[styles.captureButton, focused && styles.captureButtonFocused]}
          onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}
          activeOpacity={0.85}
        >
          <View style={styles.captureButtonInner}>
            <Ionicons name="camera" size={28} color="#FFF" />
          </View>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

// ========================================
// TAB ICON COMPONENT
// ========================================
const TabIcon = ({ 
  name, 
  focused, 
  label
}: { 
  name: string; 
  focused: boolean; 
  label: string;
}) => (
  <View style={styles.tabIconContainer}>
    <View style={[styles.iconWrapper, focused && styles.iconWrapperActive]}>
      <Ionicons 
        name={name as any} 
        size={22} 
        color={focused ? COLORS.primary : COLORS.textMuted} 
      />
    </View>
  </View>
);

// ========================================
// MAIN TAB LAYOUT - 5 TABS
// ========================================
export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarBackground: () => (
          <View style={styles.tabBarBg}>
            <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
          </View>
        ),
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: styles.tabLabel,
      }}
    >
      {/* TAB 1: HOME - Daily Dashboard */}
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'home' : 'home-outline'} focused={focused} label="Home" />
          ),
        }}
      />

      {/* TAB 2: INSIGHTS - Data & Trends */}
      <Tabs.Screen
        name="insights"
        options={{
          title: 'Insights',
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'stats-chart' : 'stats-chart-outline'} focused={focused} label="Insights" />
          ),
        }}
      />

      {/* TAB 3: CAPTURE - Central Action */}
      <Tabs.Screen
        name="capture"
        options={{
          title: '',
          tabBarIcon: ({ focused }) => <AnimatedCaptureButton focused={focused} />,
          tabBarLabel: () => null,
        }}
        listeners={{
          tabPress: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
        }}
      />

      {/* TAB 4: COACH - AI + Content */}
      <Tabs.Screen
        name="coach"
        options={{
          title: 'Coach',
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'chatbubbles' : 'chatbubbles-outline'} focused={focused} label="Coach" />
          ),
        }}
      />

      {/* TAB 5: YOU - Profile & Settings */}
      <Tabs.Screen
        name="you"
        options={{
          title: 'You',
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'person-circle' : 'person-circle-outline'} focused={focused} label="You" />
          ),
        }}
      />

      {/* HIDDEN: Keep old tabs but hide them */}
      <Tabs.Screen name="profile" options={{ href: null }} />
      <Tabs.Screen name="explore" options={{ href: null }} />
      <Tabs.Screen name="chat" options={{ href: null }} />
    </Tabs>
  );
}

// ========================================
// STYLES
// ========================================
const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: TAB_BAR_HEIGHT,
    backgroundColor: 'transparent',
    borderTopWidth: 0,
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
    paddingTop: 10,
    elevation: 0,
  },
  tabBarBg: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 15, 26, 0.95)',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  tabIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapper: {
    width: 40,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  iconWrapperActive: {
    backgroundColor: `${COLORS.primary}15`,
  },

  // Capture Button
  captureButtonWrapper: {
    position: 'absolute',
    top: -26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureGlow: {
    position: 'absolute',
    width: CAPTURE_BUTTON_SIZE + 36,
    height: CAPTURE_BUTTON_SIZE + 36,
    borderRadius: (CAPTURE_BUTTON_SIZE + 36) / 2,
    backgroundColor: COLORS.primary,
  },
  captureButton: {
    width: CAPTURE_BUTTON_SIZE,
    height: CAPTURE_BUTTON_SIZE,
    borderRadius: CAPTURE_BUTTON_SIZE / 2,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 12,
  },
  captureButtonFocused: {
    backgroundColor: COLORS.primaryDark,
  },
  captureButtonInner: {
    width: CAPTURE_BUTTON_SIZE - 8,
    height: CAPTURE_BUTTON_SIZE - 8,
    borderRadius: (CAPTURE_BUTTON_SIZE - 8) / 2,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
});
