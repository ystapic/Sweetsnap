import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useUser } from '../src/context/UserContext';
import { useAuth } from '../src/context/AuthContext';
import Animated, { FadeIn } from 'react-native-reanimated';

export default function SplashScreen() {
  const router = useRouter();
  const { isLoading: userLoading, isOnboarded, profile } = useUser();
  const { isLoading: authLoading, isAuthenticated, isDemoMode } = useAuth();

  useEffect(() => {
    // Wait for both auth and user context to finish loading
    if (!authLoading && !userLoading) {
      const timer = setTimeout(() => {
        if (!isAuthenticated && !isDemoMode) {
          // Not authenticated, go to login
          router.replace('/login');
        } else if (!isOnboarded || !profile) {
          // Authenticated but not onboarded
          router.replace('/onboarding');
        } else {
          // Fully set up, go to home
          router.replace('/(tabs)/home');
        }
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [authLoading, userLoading, isAuthenticated, isDemoMode, isOnboarded, profile]);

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
