import React from 'react';
import { Tabs } from 'expo-router';
import { View, StyleSheet, Platform, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useAppState, getStateColor } from '../../src/context/AppStateContext';

// Tab bar height
const TAB_BAR_HEIGHT = Platform.OS === 'ios' ? 88 : 70;
const CAPTURE_BUTTON_SIZE = 64;

export default function TabLayout() {
  const { state } = useAppState();
  const stateColor = getStateColor(state.dailyState);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarBackground: () => (
          <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
        ),
        tabBarActiveTintColor: '#FFF',
        tabBarInactiveTintColor: '#666',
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
                size={24} 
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
                size={24} 
                color={color} 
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
                activeOpacity={0.9}
              >
                <Ionicons name="camera" size={28} color="#FFF" />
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
        name="chat"
        options={{
          title: 'Coach',
          tabBarIcon: ({ focused, color }) => (
            <View style={styles.tabIconContainer}>
              <Ionicons 
                name={focused ? 'chatbubbles' : 'chatbubbles-outline'} 
                size={24} 
                color={color} 
              />
              {focused && <View style={[styles.activeIndicator, { backgroundColor: '#FF9800' }]} />}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused, color }) => (
            <View style={styles.tabIconContainer}>
              <Ionicons 
                name={focused ? 'person' : 'person-outline'} 
                size={24} 
                color={color} 
              />
              {focused && <View style={[styles.activeIndicator, { backgroundColor: '#9C88FF' }]} />}
            </View>
          ),
        }}
      />
      {/* Hidden screens that shouldn't show in tab bar */}
      <Tabs.Screen
        name="explore"
        options={{
          href: null, // Hide from tab bar - content lives inside Insights/Profile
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
    backgroundColor: 'rgba(10, 10, 15, 0.95)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
    paddingTop: 10,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
  },
  tabIcon: {
    marginTop: 4,
  },
  tabIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activeIndicator: {
    position: 'absolute',
    bottom: -8,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  captureButtonWrapper: {
    position: 'absolute',
    top: -20,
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
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 3,
    borderColor: '#0A0A0F',
  },
  captureButtonFocused: {
    backgroundColor: '#5A52E0',
    transform: [{ scale: 1.05 }],
  },
});
