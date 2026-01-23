import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useUser } from '../src/context/UserContext';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

export default function SplashScreen() {
  const router = useRouter();
  const { isLoading, isOnboarded, profile } = useUser();

  useEffect(() => {
    if (!isLoading) {
      const timer = setTimeout(() => {
        if (!isOnboarded || !profile) {
          router.replace('/onboarding');
        } else {
          router.replace('/home');
        }
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [isLoading, isOnboarded, profile]);

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#0A0A0A', '#1A1A2E', '#0A0A0A']}
        style={styles.gradient}
      >
        <Animated.View entering={FadeIn.duration(800)} style={styles.content}>
          <Text style={styles.title}>Sweet</Text>
          <Text style={styles.titleAccent}>Snap</Text>
          <Text style={styles.subtitle}>Smart Insulin Guidance</Text>
        </Animated.View>
        <ActivityIndicator size="large" color="#6C63FF" style={styles.loader} />
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  gradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
  },
  title: {
    fontSize: 56,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -2,
  },
  titleAccent: {
    fontSize: 56,
    fontWeight: '800',
    color: '#6C63FF',
    letterSpacing: -2,
    marginTop: -10,
  },
  subtitle: {
    fontSize: 16,
    color: '#888',
    marginTop: 16,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  loader: {
    position: 'absolute',
    bottom: 100,
  },
});
