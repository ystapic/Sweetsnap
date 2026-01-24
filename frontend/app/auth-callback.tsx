import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

export default function AuthCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  useEffect(() => {
    handleCallback();
  }, []);

  const handleCallback = async () => {
    try {
      // Try to get session_id from various sources
      let sessionId = params.session_id as string;

      // Also check URL hash (for web)
      if (!sessionId && typeof window !== 'undefined') {
        const hash = window.location.hash;
        if (hash.includes('session_id=')) {
          sessionId = hash.split('session_id=')[1]?.split('&')[0];
        }
      }

      // Check Linking URL
      if (!sessionId) {
        const url = await Linking.getInitialURL();
        if (url) {
          const parsedUrl = new URL(url);
          sessionId = parsedUrl.searchParams.get('session_id') ||
            parsedUrl.hash.replace('#session_id=', '');
        }
      }

      if (sessionId) {
        // Exchange session_id for session_token
        const response = await axios.post(`${API_URL}/api/auth/session`, {
          session_id: sessionId,
        });

        const { session_token } = response.data;
        await AsyncStorage.setItem('session_token', session_token);
        await AsyncStorage.setItem('isDemoMode', 'false');

        // Clean URL and navigate to onboarding/home
        if (typeof window !== 'undefined') {
          window.history.replaceState({}, '', window.location.pathname);
        }

        router.replace('/onboarding');
      } else {
        // No session_id found, go back to login
        router.replace('/login');
      }
    } catch (error) {
      console.error('Auth callback error:', error);
      router.replace('/login');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <ActivityIndicator size="large" color="#6C63FF" />
        <Text style={styles.text}>Completing sign in...</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0F',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    gap: 20,
  },
  text: {
    fontSize: 16,
    color: '#888',
  },
});
