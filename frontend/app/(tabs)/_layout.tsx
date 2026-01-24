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
import { useAppState, getStateColor } from '../../src/context/AppStateContext';
import { COLORS, RADIUS } from '../../src/components/ui';

const TAB_BAR_HEIGHT = Platform.OS === 'ios' ? 88 : 72;
const CAPTURE_BUTTON_SIZE = 64;

// ========================================
// ANIMATED CAPTURE BUTTON (Breathing Effect)
// ========================================
const AnimatedCaptureButton = ({ focused }: { focused: boolean }) => {
  const scale = useSharedValue(1);
  const glowOpacity = useSharedValue(0.3);

  useEffect(() => {
    // Breathing animation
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
      {/* Outer Glow */}
      <Animated.View style={[styles.captureGlow, glowStyle]} />
      
      {/* Button */}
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
  color 
}: { 
  name: string; 
  focused: boolean; 
  color: string;
}) => (
  <View style={styles.tabIconContainer}>
    <Ionicons 
      name={name as any} 
      size={24} 
      color={focused ? COLORS.primary : color} 
    />
    {focused && (
      <View style={[styles.activeIndicator, { backgroundColor: COLORS.primary }]} />
    )}
  </View>
);

// ========================================
// MAIN TAB LAYOUT
// ========================================
export default function TabLayout() {
  const { state } = useAppState();
  const stateColor = getStateColor(state.dailyState);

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
        tabBarActiveTintColor: COLORS.textPrimary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: styles.tabLabel,
        tabBarIconStyle: styles.tabIcon,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon name={focused ? 'home' : 'home-outline'} focused={focused} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="insights"
        options={{
          title: 'Insights',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon name={focused ? 'stats-chart' : 'stats-chart-outline'} focused={focused} color={color} />
          ),
        }}
      />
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
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explore',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon name={focused ? 'compass' : 'compass-outline'} focused={focused} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Coach',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon name={focused ? 'chatbubbles' : 'chatbubbles-outline'} focused={focused} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon name={focused ? 'person' : 'person-outline'} focused={focused} color={color} />
          ),
        }}
      />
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
    backgroundColor: 'rgba(15, 15, 26, 0.92)',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  tabIcon: {
    marginTop: 2,
  },
  tabIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    height: 36,
    width: 36,
  },
  activeIndicator: {
    position: 'absolute',
    bottom: -6,
    width: 5,
    height: 5,
    borderRadius: 3,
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
