import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useUser } from '../src/context/UserContext';
import Animated, { FadeIn } from 'react-native-reanimated';

export default function SplashScreen() {
  const router = useRouter();
  const { isLoading, isOnboarded, profile } = useUser();

  useEffect(() => {
    if (!isLoading) {
      const timer = setTimeout(() => {
        if (!isOnboarded || !profile) {
          router.replace('/onboarding');
        } else {
          router.replace('/(tabs)/home');
        }
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [isLoading, isOnboarded, profile]);

  return (
    <View style={styles.container}>
      <Animated.View entering={FadeIn.duration(800)} style={styles.content}>
        <Text style={styles.title}>Sweet</Text>
        <Text style={styles.titleAccent}>Snap</Text>
        <Text style={styles.subtitle}>Your Diabetes Companion</Text>
      </Animated.View>
      <ActivityIndicator size="large" color="#6C63FF" style={styles.loader} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A', justifyContent: 'center', alignItems: 'center' },
  content: { alignItems: 'center' },
  title: { fontSize: 56, fontWeight: '800', color: '#FFFFFF', letterSpacing: -2 },
  titleAccent: { fontSize: 56, fontWeight: '800', color: '#6C63FF', letterSpacing: -2, marginTop: -10 },
  subtitle: { fontSize: 16, color: '#888', marginTop: 16, letterSpacing: 2, textTransform: 'uppercase' },
  loader: { position: 'absolute', bottom: 100 },
});
