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

const TAB_BAR_HEIGHT = Platform.OS === 'ios' ? 88 : 70;
const CAPTURE_BUTTON_SIZE = 60;

// Animated Capture Button with breathing effect
const AnimatedCaptureButton = ({ focused }: { focused: boolean }) => {
  const scale = useSharedValue(1);
  const glowOpacity = useSharedValue(0.5);

  useEffect(() => {
    // Breathing animation
    scale.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.8, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.4, { duration: 1500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: focused ? 1.1 : scale.value }],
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
            <Ionicons name="camera" size={26} color="#FFF" />
          </View>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

export default function TabLayout() {
  const { state } = useAppState();
  const stateColor = getStateColor(state.dailyState);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarBackground: () => (
          <BlurView intensity={90} tint="dark" style={StyleSheet.absoluteFill} />
        ),
        tabBarActiveTintColor: '#FFF',
        tabBarInactiveTintColor: '#555',
        tabBarLabelStyle: styles.tabLabel,
        tabBarIconStyle: styles.tabIcon,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused, color }) => (
            <View style={styles.tabIconContainer}>
              <Ionicons 
                name={focused ? 'home' : 'home-outline'} 
                size={22} 
                color={focused ? stateColor : color} 
              />
              {focused && <View style={[styles.activeIndicator, { backgroundColor: stateColor }]} />}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="insights"
        options={{
          title: 'Insights',
          tabBarIcon: ({ focused, color }) => (
            <View style={styles.tabIconContainer}>
              <Ionicons 
                name={focused ? 'stats-chart' : 'stats-chart-outline'} 
                size={22} 
                color={focused ? '#6C63FF' : color} 
              />
              {focused && <View style={[styles.activeIndicator, { backgroundColor: '#6C63FF' }]} />}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="capture"
        options={{
          title: '',
          tabBarIcon: ({ focused }) => (
            <View style={styles.captureButtonWrapper}>
              <TouchableOpacity 
                style={[styles.captureButton, focused && styles.captureButtonFocused]}
                onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}
                activeOpacity={0.85}
              >
                <View style={styles.captureButtonInner}>
                  <Ionicons name="camera" size={26} color="#FFF" />
                </View>
              </TouchableOpacity>
            </View>
          ),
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
            <View style={styles.tabIconContainer}>
              <Ionicons 
                name={focused ? 'compass' : 'compass-outline'} 
                size={22} 
                color={focused ? '#4CAF50' : color} 
              />
              {focused && <View style={[styles.activeIndicator, { backgroundColor: '#4CAF50' }]} />}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Coach',
          tabBarIcon: ({ focused, color }) => (
            <View style={styles.tabIconContainer}>
              <Ionicons 
                name={focused ? 'chatbubbles' : 'chatbubbles-outline'} 
                size={22} 
                color={focused ? '#FF9800' : color} 
              />
              {focused && <View style={[styles.activeIndicator, { backgroundColor: '#FF9800' }]} />}
            </View>
          ),
        }}
      />
      {/* Profile is accessible as BOTH tab and header avatar */}
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused, color }) => (
            <View style={styles.tabIconContainer}>
              <Ionicons 
                name={focused ? 'person' : 'person-outline'} 
                size={22} 
                color={focused ? '#6C63FF' : color} 
              />
              {focused && <View style={[styles.activeIndicator, { backgroundColor: '#6C63FF' }]} />}
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: TAB_BAR_HEIGHT,
    backgroundColor: 'rgba(10, 10, 15, 0.92)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
    paddingTop: 8,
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
    height: 32,
  },
  activeIndicator: {
    position: 'absolute',
    bottom: -6,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  captureButtonWrapper: {
    position: 'absolute',
    top: -24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureButton: {
    width: CAPTURE_BUTTON_SIZE,
    height: CAPTURE_BUTTON_SIZE,
    borderRadius: CAPTURE_BUTTON_SIZE / 2,
    backgroundColor: '#6C63FF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6C63FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 10,
  },
  captureButtonFocused: {
    backgroundColor: '#5A52E0',
    transform: [{ scale: 1.08 }],
  },
  captureButtonInner: {
    width: CAPTURE_BUTTON_SIZE - 6,
    height: CAPTURE_BUTTON_SIZE - 6,
    borderRadius: (CAPTURE_BUTTON_SIZE - 6) / 2,
    backgroundColor: '#6C63FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
});
